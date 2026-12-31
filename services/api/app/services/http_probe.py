"""HTTP application measurements, independent of the simulated radio model."""
from __future__ import annotations

from datetime import datetime, timezone
from ipaddress import ip_address
from statistics import fmean
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import HttpProbeRun, NetworkMeasurement

BLOCK_BYTES = 512 * 1024
ROUNDS = 5
HISTORY_LIMIT = 100
CAMPAIGN_PATTERN = r"^[A-Z0-9][A-Z0-9_-]{0,31}$"
Duration = Annotated[float, Field(gt=0, le=30_000, allow_inf_nan=False, strict=True)]
Timings = Annotated[list[Duration], Field(min_length=ROUNDS, max_length=ROUNDS)]


class ProbeSamples(BaseModel):
    model_config = ConfigDict(extra="forbid")
    block_bytes: Literal[524288]
    idle_ms: Timings
    concurrent_ms: Timings
    upload_ms: Timings
    download_ms: Duration


class ProbeSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    campaign: str = Field(pattern=CAMPAIGN_PATTERN)
    profile: Literal["5G", "4G", "WIFI", "UNKNOWN", "LOOPBACK", "LAN"]
    samples: ProbeSamples


def endpoint_scope(host: str) -> str:
    """Classify the API address only. A DNS name cannot establish a radio technology."""
    name = host.lower().rstrip(".")
    if name == "localhost" or name.endswith(".localhost"):
        return "LOOPBACK"
    if name.endswith((".local", ".lan")) or "." not in name and ":" not in name:
        return "LAN"
    try:
        addr = ip_address(name)
    except ValueError:
        return "UNVERIFIED"
    addr = getattr(addr, "ipv4_mapped", None) or addr
    if addr.is_loopback:
        return "LOOPBACK"
    return "UNVERIFIED" if addr.is_global else "LAN"


def utc_timestamp(value: datetime) -> str:
    # SQLite returns naive UTC while PostgreSQL preserves the zone.
    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).astimezone(timezone.utc).isoformat()


def probe_result(row: HttpProbeRun) -> dict:
    samples = ProbeSamples.model_validate(row.samples)
    idle = samples.idle_ms
    return {
        "id": row.id, "measured_at": utc_timestamp(row.measured_at),
        "profile": row.profile, "campaign": row.campaign, "endpoint": row.endpoint,
        "mode": "MEASURED", "source": "BROWSER_HTTP_V1", "samples": row.samples,
        "rtt_ms": round(fmean(idle), 3),
        "jitter_ms": round(fmean(abs(b - a) for a, b in zip(idle, idle[1:])), 3),
        "uplink_mbps": round(BLOCK_BYTES * 8 / (1000 * fmean(samples.upload_ms)), 3),
        "downlink_mbps": round(BLOCK_BYTES * 8 / (1000 * samples.download_ms), 3),
        "packet_loss_pct": None,
    }


def network_history(db: Session, project_id: str, limit: int = 40) -> list[dict]:
    """One chronological view for analytics, reports and the assistant."""
    legacy = db.scalars(
        select(NetworkMeasurement).where(NetworkMeasurement.project_id == project_id)
        .order_by(NetworkMeasurement.measured_at.desc()).limit(limit)
    )
    rows = []
    for r in legacy:
        measured = r.mode == "MEASURED"
        rows.append({
            "id": r.id, "profile": r.profile, "mode": r.mode,
            "source": "CLIENT_SUMMARY" if measured else r.mode,
            "rtt_ms": r.rtt_ms, "jitter_ms": r.jitter_ms,
            "uplink_mbps": r.uplink_mbps, "downlink_mbps": r.downlink_mbps,
            # Older browser summaries included HTTP failures and policy estimates.
            "packet_loss_pct": None if measured else r.packet_loss_pct,
            "twin_sync_delay_ms": None if measured else r.twin_sync_delay_ms,
            "edge_inference_ms": None if measured else r.edge_inference_ms,
            "stream_bitrate_kbps": None if measured else r.stream_bitrate_kbps,
            "stream_fps": None if measured else r.stream_fps,
            "measured_at": utc_timestamp(r.measured_at),
        })
    probes = db.scalars(
        select(HttpProbeRun).where(HttpProbeRun.project_id == project_id)
        .order_by(HttpProbeRun.measured_at.desc()).limit(limit)
    )
    for probe in probes:
        result = probe_result(probe)
        result.pop("samples")
        rows.append(dict(result, twin_sync_delay_ms=None, edge_inference_ms=None,
                         stream_bitrate_kbps=None, stream_fps=None))
    return sorted(rows, key=lambda row: row["measured_at"], reverse=True)[:limit]
