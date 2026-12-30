"""RBAC definitions (10 roles) & strict tenant-isolated FastAPI authorization dependencies."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Callable

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.models.entities import (
    OrganizationMember,
    Project,
    ProjectMember,
    Role,
    RolePermission,
    Permission,
    User,
    UserSession,
)

bearer_scheme = HTTPBearer(auto_error=False)

# Canonical 10 roles specified in Master Prompt Section 11
ROLE_PERMISSIONS: dict[str, list[str]] = {
    "super_admin": [
        "admin:read", "admin:write", "org:read", "org:write",
        "project:read", "project:write", "bim:read", "bim:write",
        "digital_twin:read", "digital_twin:write",
        "progress:read", "progress:write", "progress:verify",
        "safety:read", "safety:write", "safety:review",
        "equipment:read", "equipment:write",
        "iot:read", "iot:write", "telemetry:ingest",
        "camera:read", "camera:write",
        "network:read", "network:write",
        "ai:read", "ai:write",
        "assistant:query",
        "alerts:read", "alerts:write",
        "reports:read", "reports:export",
        "audit:read",
    ],
    "org_admin": [
        "org:read", "org:write",
        "project:read", "project:write", "bim:read", "bim:write",
        "digital_twin:read", "digital_twin:write",
        "progress:read", "progress:write", "progress:verify",
        "safety:read", "safety:write", "safety:review",
        "equipment:read", "equipment:write",
        "iot:read", "iot:write",
        "camera:read", "camera:write",
        "network:read", "network:write",
        "ai:read", "assistant:query",
        "alerts:read", "alerts:write",
        "reports:read", "reports:export",
        "audit:read",
    ],
    "project_manager": [
        "org:read",
        "project:read", "project:write", "bim:read",
        "digital_twin:read", "digital_twin:write",
        "progress:read", "progress:write", "progress:verify",
        "safety:read", "safety:review",
        "equipment:read", "equipment:write",
        "iot:read", "camera:read", "network:read", "network:write",
        "ai:read", "assistant:query",
        "alerts:read", "alerts:write",
        "reports:read", "reports:export",
    ],
    "site_engineer": [
        "project:read", "bim:read", "digital_twin:read",
        "progress:read", "progress:write",
        "safety:read", "safety:write",
        "equipment:read", "equipment:write",
        "iot:read", "camera:read", "network:read",
        "assistant:query", "alerts:read", "reports:read",
    ],
    "safety_officer": [
        "project:read", "digital_twin:read",
        "progress:read",
        "safety:read", "safety:write", "safety:review",
        "camera:read", "iot:read", "network:read",
        "assistant:query",
        "alerts:read", "alerts:write",
        "reports:read", "reports:export",
    ],
    "bim_engineer": [
        "project:read", "bim:read", "bim:write",
        "digital_twin:read", "digital_twin:write",
        "progress:read", "iot:read", "assistant:query",
        "alerts:read", "reports:read",
    ],
    "iot_technician": [
        "project:read", "digital_twin:read",
        "equipment:read", "equipment:write",
        "iot:read", "iot:write", "telemetry:ingest",
        "camera:read", "camera:write",
        "network:read", "network:write",
        "alerts:read", "alerts:write", "assistant:query",
    ],
    "ai_researcher": [
        "project:read", "digital_twin:read",
        "safety:read", "progress:read", "equipment:read",
        "iot:read", "camera:read", "network:read", "network:write",
        "ai:read", "ai:write", "assistant:query",
        "alerts:read", "reports:read", "reports:export",
    ],
    "worker": [
        "project:read", "digital_twin:read",
        "progress:read", "progress:write",
        "safety:read", "safety:write",
        "alerts:read", "assistant:query",
    ],
    "client_observer": [
        "project:read", "bim:read", "digital_twin:read",
        "progress:read", "safety:read", "equipment:read",
        "network:read", "reports:read",
    ],
}

ROLE_DESCRIPTIONS: dict[str, tuple[str, str]] = {
    "super_admin": ("Super Administrator", "Quản trị viên hệ thống tối cao — platform-wide governance"),
    "org_admin": ("Organization Administrator", "Quản trị viên tổ chức — manages org users and projects"),
    "project_manager": ("Project Manager", "Quản lý dự án — assets, schedules, approvals, team"),
    "site_engineer": ("Site Engineer", "Kỹ sư hiện trường — progress updates and inspections"),
    "safety_officer": ("Safety Officer", "Cán bộ an toàn lao động — incident review and resolution"),
    "bim_engineer": ("BIM Engineer", "Kỹ sư BIM — IFC upload and digital twin mapping"),
    "iot_technician": ("IoT Technician", "Kỹ thuật viên IoT — devices, sensors, telemetry, cameras"),
    "ai_researcher": ("AI Researcher", "Nhà nghiên cứu AI — datasets, models, experiments"),
    "worker": ("Construction Worker", "Công nhân — assigned tasks and field safety reports"),
    "client_observer": ("Client / Observer", "Chủ đầu tư / Quan sát viên — read-only project access"),
}


def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    token: str | None = None
    if creds and creds.scheme.lower() == "bearer":
        token = creds.credentials
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    try:
        payload = decode_token(token, expected_type="access")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired access token.")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed token subject.")

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account inactive or missing.")

    request.state.user_id = user.id
    request.state.token_roles = payload.get("roles", [])
    return user


def get_user_permissions_for_role_names(role_names: set[str]) -> set[str]:
    perms: set[str] = set()
    for name in role_names:
        perms.update(ROLE_PERMISSIONS.get(name, []))
    return perms


def get_user_global_roles(db: Session, user: User) -> set[str]:
    roles: set[str] = set()
    if user.is_super_admin:
        roles.add("super_admin")
    org_roles = db.execute(
        select(Role.name)
        .join(OrganizationMember, OrganizationMember.role_id == Role.id)
        .where(OrganizationMember.user_id == user.id)
    ).scalars().all()
    roles.update(org_roles)
    return roles


def get_user_project_roles(db: Session, user: User, project_id: str) -> set[str]:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    if user.is_super_admin:
        return {"super_admin"}

    roles: set[str] = set()
    # Check org admin within same tenant ONLY
    org_role = db.execute(
        select(Role.name)
        .join(OrganizationMember, OrganizationMember.role_id == Role.id)
        .where(
            OrganizationMember.user_id == user.id,
            OrganizationMember.organization_id == project.organization_id,
        )
    ).scalars().all()
    for r in org_role:
        if r == "org_admin":
            roles.add("org_admin")

    proj_roles = db.execute(
        select(Role.name)
        .join(ProjectMember, ProjectMember.role_id == Role.id)
        .where(ProjectMember.user_id == user.id, ProjectMember.project_id == project_id)
    ).scalars().all()
    roles.update(proj_roles)
    return roles


def require_project_permission(permission: str) -> Callable:
    def _dependency(
        project_id: str,
        user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> tuple[User, Project, set[str]]:
        project = db.get(Project, project_id)
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

        roles = get_user_project_roles(db, user, project_id)
        if not roles:
            # Strict cross-tenant / non-member rejection
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: you are not a member of this project or organization.",
            )
        perms = get_user_permissions_for_role_names(roles)
        if permission not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission '{permission}' for this project.",
            )
        return user, project, roles

    return _dependency


def require_global_permission(permission: str) -> Callable:
    def _dependency(
        user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> tuple[User, set[str]]:
        roles = get_user_global_roles(db, user)
        perms = get_user_permissions_for_role_names(roles)
        if permission not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission '{permission}'.",
            )
        return user, roles

    return _dependency


def verify_user_org_membership(db: Session, user: User, org_id: str, required_roles: set[str] | None = None) -> set[str]:
    if user.is_super_admin:
        return {"super_admin"}
    roles = set(
        db.execute(
            select(Role.name)
            .join(OrganizationMember, OrganizationMember.role_id == Role.id)
            .where(OrganizationMember.user_id == user.id, OrganizationMember.organization_id == org_id)
        ).scalars().all()
    )
    if not roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization tenant access denied.")
    if required_roles and not (roles & required_roles):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient organization role.")
    return roles


def user_accessible_project_ids(db: Session, user: User) -> list[str]:
    if user.is_super_admin:
        return list(db.execute(select(Project.id)).scalars().all())
    # Org admins see all projects inside their own org(s)
    admin_org_ids = list(
        db.execute(
            select(OrganizationMember.organization_id)
            .join(Role, Role.id == OrganizationMember.role_id)
            .where(OrganizationMember.user_id == user.id, Role.name == "org_admin")
        ).scalars().all()
    )
    ids: set[str] = set()
    if admin_org_ids:
        ids.update(
            db.execute(select(Project.id).where(Project.organization_id.in_(admin_org_ids))).scalars().all()
        )
    ids.update(
        db.execute(select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)).scalars().all()
    )
    return list(ids)
