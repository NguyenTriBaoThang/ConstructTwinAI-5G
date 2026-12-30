"""
AI-M7: Digital Twin State Fusion Engine
=======================================
Fuses observations from IoT telemetry, AI vision detections, manual inspections,
and schedule updates into canonical AssetState records.

Handles:
  - Duplicate event suppression via idempotency keys
  - Out-of-order event detection via sequence numbers & timestamps
  - Source reliability weighting (MANUAL_VERIFIED > IOT_REAL > AI_VISION > IOT_SIMULATED)
  - Staleness detection (marks states older than STALE_THRESHOLD_SECONDS)
  - Immutable AssetEvent audit history
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import Asset, AssetEvent, AssetState

settings = get_settings()

SOURCE_RELIABILITY: dict[str, float] = {
    "MANUAL_VERIFIED": 1.00,
    "INSPECTION": 0.95,
    "IOT_REAL": 0.90,
    "AI_VISION": 0.78,
    "SCHEDULE": 0.75,
    "IOT_SIMULATED": 0.65,
    "MANUAL": 0.85,
}

STATUS_SEVERITY: dict[str, int] = {
    "CRITICAL": 5,
    "WARNING": 4,
    "DELAYED": 3,
    "OFFLINE": 3,
    "UNDER_MAINTENANCE": 2,
    "UNVERIFIED": 2,
    "UNDER_CONSTRUCTION": 1,
    "PLANNED": 1,
    "NORMAL": 0,
    "COMPLETED": 0,
}


def compute_freshness(observed_at: datetime | None, threshold_seconds: int | None = None) -> tuple[bool, float]:
    """Return (is_stale, age_seconds)."""
    if observed_at is None:
        return True, -1.0
    if observed_at.tzinfo is None:
        observed_at = observed_at.replace(tzinfo=timezone.utc)
    age = (datetime.now(timezone.utc) - observed_at).total_seconds()
    thresh = threshold_seconds if threshold_seconds is not None else settings.STALE_THRESHOLD_SECONDS
    return age > thresh, max(0.0, round(age, 2))


def fuse_asset_observation(
    db: Session,
    *,
    asset: Asset,
    status: str,
    source: str,
    confidence: float,
    quality_flag: str,
    payload: dict[str, Any],
    observed_at: datetime | None = None,
    sequence_num: int = 0,
    idempotency_key: str | None = None,
    event_type: str = "STATE_OBSERVATION",
) -> tuple[AssetState, bool]:
    """
    Fuse a single observation into AssetState.
    Returns (state, was_applied). Duplicate idempotency keys return (existing_state, False).
    """
    obs_time = observed_at or datetime.now(timezone.utc)
    if obs_time.tzinfo is None:
        obs_time = obs_time.replace(tzinfo=timezone.utc)

    # 1. Deduplicate via idempotency key
    if idempotency_key:
        dup = db.execute(
            select(AssetEvent).where(AssetEvent.idempotency_key == idempotency_key)
        ).scalar_one_or_none()
        if dup:
            existing = db.get(AssetState, asset.id)
            return existing, False  # type: ignore[return-value]

    state = db.get(AssetState, asset.id)
    now = datetime.now(timezone.utc)

    if state is None:
        state = AssetState(
            asset_id=asset.id,
            project_id=asset.project_id,
            status=status,
            source=source,
            confidence=confidence,
            quality_flag=quality_flag,
            verification_status="VERIFIED" if source in ("MANUAL_VERIFIED", "INSPECTION") else "UNVERIFIED",
            version=1,
            last_sequence=sequence_num,
            payload_json=payload,
            observed_at=obs_time,
            updated_at=now,
        )
        db.add(state)
        asset.status = status
        applied = True
    else:
        existing_obs = state.observed_at
        if existing_obs.tzinfo is None:
            existing_obs = existing_obs.replace(tzinfo=timezone.utc)

        # 2. Out-of-order check
        is_older = obs_time < existing_obs
        is_stale_seq = sequence_num > 0 and state.last_sequence > 0 and sequence_num < state.last_sequence

        # 3. Conflict resolution using reliability-weighted score + safety-first escalation
        new_rel = SOURCE_RELIABILITY.get(source, 0.5) * max(0.1, min(1.0, confidence))
        old_rel = SOURCE_RELIABILITY.get(state.source, 0.5) * max(0.1, min(1.0, state.confidence))
        safety_escalation = STATUS_SEVERITY.get(status, 0) >= 4 and STATUS_SEVERITY.get(status, 0) > STATUS_SEVERITY.get(state.status, 0)

        if (not is_older and not is_stale_seq) and (new_rel >= old_rel * 0.75 or safety_escalation or (obs_time - existing_obs).total_seconds() > 30):
            state.status = status
            state.source = source
            state.confidence = round(confidence, 4)
            state.quality_flag = quality_flag
            state.version += 1
            if sequence_num > 0:
                state.last_sequence = sequence_num
            state.payload_json = {**(state.payload_json or {}), **payload}
            state.observed_at = obs_time
            state.updated_at = now
            if source in ("MANUAL_VERIFIED", "INSPECTION"):
                state.verification_status = "VERIFIED"
            asset.status = status
            applied = True
        else:
            applied = False

    # 4. Append immutable event log (even out-of-order events are kept for audit/reconciliation)
    ev = AssetEvent(
        organization_id=asset.organization_id,
        project_id=asset.project_id,
        asset_id=asset.id,
        idempotency_key=idempotency_key,
        sequence_num=sequence_num,
        event_type=event_type if applied else f"{event_type}_SUPERSEDED",
        source=source,
        quality_flag=quality_flag,
        status_after=state.status,
        confidence=confidence,
        payload_json=payload,
        observed_at=obs_time,
        ingested_at=now,
    )
    db.add(ev)
    return state, applied
