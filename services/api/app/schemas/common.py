"""Pydantic v2 Request / Response Schemas for ConstructTwinAI-5G API."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)
    totp_code: str | None = None


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    preferred_locale: str = Field(default="vi", pattern="^(vi|en)$")


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict[str, Any]


class OrganizationCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    slug: str = Field(..., min_length=2, max_length=120, pattern="^[a-z0-9-]+$")
    description: str = ""
    country: str = "Vietnam"


class ProjectCreate(BaseModel):
    organization_id: str
    code: str = Field(..., min_length=2, max_length=40)
    name: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    location: str = ""
    latitude: float | None = None
    longitude: float | None = None


class AssetCreate(BaseModel):
    asset_code: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=200)
    category: str = "EQUIPMENT"
    description: str = ""
    glb_node_name: str = ""
    pos_x: float = 0.0
    pos_y: float = 0.0
    pos_z: float = 0.0
    progress_weight: float = 0.0


class TelemetryIngestRequest(BaseModel):
    device_code: str
    asset_code: str | None = None
    trace_id: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")
    sequence_num: int = 0
    idempotency_key: str | None = None
    temperature_c: float | None = None
    humidity_pct: float | None = None
    vibration_mms: float | None = None
    current_a: float | None = None
    voltage_v: float | None = None
    light_lux: float | None = None
    battery_pct: float | None = None
    connection_quality: float | None = None
    data_source: str = Field(default="SIMULATED", pattern="^(REAL|SIMULATED)$")
    recorded_at: datetime | None = None


class DeviceCreate(BaseModel):
    device_code: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=160)
    asset_id: str | None = None
    device_type: str = "ESP32_WIFI_NODE"
    connectivity: str = "WIFI_TO_5G_GW"
    data_source: str = Field(default="SIMULATED", pattern="^(REAL|SIMULATED)$")


class SafetyIncidentCreate(BaseModel):
    asset_id: str | None = None
    camera_id: str | None = None
    incident_type: str = "MISSING_HELMET"
    severity: str = Field(default="HIGH", pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    description: str = ""
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    data_source: str = Field(default="MANUAL", pattern="^(REAL|SIMULATED|MANUAL)$")


class SafetyReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(CONFIRMED|FALSE_POSITIVE|IN_PROGRESS|RESOLVED)$")
    resolution_notes: str = ""


class TaskProgressUpdate(BaseModel):
    reported_pct: float = Field(..., ge=0.0, le=100.0)
    note: str = ""


class NetworkOptimizeRequest(BaseModel):
    bandwidth_mbps: float = Field(..., gt=0.01, le=5000.0)
    rtt_ms: float = Field(..., ge=0.1, le=5000.0)
    packet_loss_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    jitter_ms: float = Field(default=2.0, ge=0.0, le=1000.0)
    edge_load_pct: float = Field(default=35.0, ge=0.0, le=100.0)
    event_severity: str = Field(default="HIGH", pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    asset_importance: float = Field(default=0.8, ge=0.0, le=1.0)
    twin_state_age_s: float = Field(default=1.5, ge=0.0, le=3600.0)


class AssistantQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    project_id: str | None = None
    locale: str = Field(default="vi", pattern="^(vi|en)$")


class ReportCreateRequest(BaseModel):
    report_type: str = Field(default="PROGRESS", pattern="^(PROGRESS|SAFETY|EQUIPMENT|NETWORK|DAILY)$")
    title: str = Field(default="", max_length=240)
    file_format: str = Field(default="PDF", pattern="^(PDF|CSV)$")


class MaintenanceCreate(BaseModel):
    asset_id: str
    title: str = Field(..., min_length=3, max_length=220)
    priority: str = Field(default="MEDIUM", pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    notes: str = ""


class AlertActionRequest(BaseModel):
    action: str = Field(..., pattern="^(ACKNOWLEDGE|RESOLVE)$")
    note: str = ""


class MemberAssignRequest(BaseModel):
    email: str
    role_name: str
