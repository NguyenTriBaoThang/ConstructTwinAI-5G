"""Authentication, Session Revocation, Refresh Rotation & Optional TOTP MFA."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rbac import (
    get_current_user,
    get_user_global_roles,
    get_user_permissions_for_role_names,
)
from app.core.security import (
    auth_rate_limiter,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_totp_secret,
    hash_password,
    hash_token,
    totp_provisioning_uri,
    validate_password_strength,
    verify_password,
    verify_totp_code,
)
from app.models.entities import OrganizationMember, Role, User, UserSession
from app.schemas.common import LoginRequest, RefreshRequest, RegisterRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


def _serialize_user(db: Session, user: User) -> dict:
    roles = sorted(get_user_global_roles(db, user))
    perms = sorted(get_user_permissions_for_role_names(set(roles)))
    org_ids = list(
        db.execute(
            select(OrganizationMember.organization_id).where(OrganizationMember.user_id == user.id)
        ).scalars().all()
    )
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_super_admin": user.is_super_admin,
        "preferred_locale": user.preferred_locale,
        "mfa_enabled": user.mfa_enabled,
        "roles": roles,
        "permissions": perms,
        "organization_ids": org_ids,
    }


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    if not auth_rate_limiter.allow(f"login:{ip}"):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many login attempts. Try again shortly.")

    email = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if user and user.locked_until:
        lu = user.locked_until.replace(tzinfo=timezone.utc) if user.locked_until.tzinfo is None else user.locked_until
        if lu > now:
            raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="Account temporarily locked due to repeated failed attempts.")

    if not user or not verify_password(payload.password, user.password_hash):
        if user:
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= settings.PASSWORD_LOCKOUT_ATTEMPTS:
                user.locked_until = now + timedelta(minutes=settings.PASSWORD_LOCKOUT_MINUTES)
            record_audit(db, "AUTH_LOGIN_FAILED", "user", user.id, user.id, ip_address=ip, outcome="DENIED")
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")

    if user.mfa_enabled:
        if not payload.totp_code or not verify_totp_code(user.mfa_secret or "", payload.totp_code):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Valid TOTP MFA code required.")

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now

    uinfo = _serialize_user(db, user)
    access_token, _ajti, _aexp = create_access_token(user.id, user.email, uinfo["roles"], uinfo["organization_ids"])
    refresh_token, _rjti, fam, rexp = create_refresh_token(user.id)

    db.add(UserSession(
        user_id=user.id,
        refresh_token_hash=hash_token(refresh_token),
        token_family=fam,
        ip_address=ip,
        user_agent=(request.headers.get("user-agent") or "")[:250],
        expires_at=rexp,
    ))
    record_audit(db, "AUTH_LOGIN_SUCCESS", "user", user.id, user.id, ip_address=ip)
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=uinfo,
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    if not auth_rate_limiter.allow(f"reg:{ip}"):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded.")

    ok, msg = validate_password_strength(payload.password)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    email = payload.email.strip().lower()
    if db.execute(select(User).where(User.email == email)).scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        is_active=True,
        is_verified=False,
        is_super_admin=False,
        preferred_locale=payload.preferred_locale,
    )
    db.add(user)
    db.flush()
    record_audit(db, "AUTH_REGISTER", "user", user.id, user.id, ip_address=ip)
    db.commit()

    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "message": "Account registered. An Organization Administrator must assign you to a project before accessing project resources.",
    }


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    try:
        data = decode_token(payload.refresh_token, expected_type="refresh")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    thash = hash_token(payload.refresh_token)
    sess = db.execute(select(UserSession).where(UserSession.refresh_token_hash == thash)).scalar_one_or_none()
    if not sess or sess.revoked:
        # Possible token replay: revoke entire family if found
        if sess:
            for s in db.execute(select(UserSession).where(UserSession.token_family == sess.token_family)).scalars().all():
                s.revoked = True
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session revoked or invalid.")

    user = db.get(User, data.get("sub"))
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable.")

    # Rotate refresh token
    sess.revoked = True
    uinfo = _serialize_user(db, user)
    access_token, _ajti, _aexp = create_access_token(user.id, user.email, uinfo["roles"], uinfo["organization_ids"])
    new_refresh, _rjti, fam, rexp = create_refresh_token(user.id, family_id=sess.token_family)

    db.add(UserSession(
        user_id=user.id,
        refresh_token_hash=hash_token(new_refresh),
        token_family=fam,
        ip_address=request.client.host if request.client else "unknown",
        user_agent=(request.headers.get("user-agent") or "")[:250],
        expires_at=rexp,
    ))
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=uinfo,
    )


@router.post("/logout")
def logout(payload: RefreshRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    thash = hash_token(payload.refresh_token)
    sess = db.execute(select(UserSession).where(UserSession.refresh_token_hash == thash, UserSession.user_id == user.id)).scalar_one_or_none()
    if sess:
        sess.revoked = True
    record_audit(db, "AUTH_LOGOUT", "user", user.id, user.id)
    db.commit()
    return {"status": "logged_out"}


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_user(db, user)


@router.post("/mfa/setup")
def mfa_setup(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    secret = generate_totp_secret()
    user.mfa_secret = secret
    user.mfa_enabled = False
    db.commit()
    return {"secret": secret, "provisioning_uri": totp_provisioning_uri(secret, user.email)}


@router.post("/mfa/enable")
def mfa_enable(code: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.mfa_secret or not verify_totp_code(user.mfa_secret, code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid TOTP verification code.")
    user.mfa_enabled = True
    record_audit(db, "AUTH_MFA_ENABLED", "user", user.id, user.id)
    db.commit()
    return {"mfa_enabled": True}


@router.post("/forgot-password")
def forgot_password(email: str):
    # Deliberately returns uniform message to prevent account enumeration
    return {
        "status": "accepted",
        "message": "If an account matches that email, a password reset link would be dispatched via configured SMTP (email delivery not active in offline MVP mode).",
    }
