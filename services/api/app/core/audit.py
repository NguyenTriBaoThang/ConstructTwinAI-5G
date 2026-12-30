"""Audit logging helper for security-relevant and operational mutations."""
from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models.entities import AuditLog


def record_audit(
    db: Session,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    user_id: str | None = None,
    organization_id: str | None = None,
    project_id: str | None = None,
    ip_address: str | None = None,
    outcome: str = "SUCCESS",
    details: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        organization_id=organization_id,
        project_id=project_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        ip_address=ip_address,
        outcome=outcome,
        details=details or {},
    )
    db.add(entry)
    return entry
