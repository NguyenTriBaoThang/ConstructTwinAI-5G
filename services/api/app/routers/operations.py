"""Operational Endpoints: Progress, Safety, Equipment/Anomaly, IoT, Cameras, Alerts, 5G Network & Reports."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.database import get_db
from app.core.rbac import require_project_permission
from app.core.security import hash_token
from app.core.websocket import ws_manager
from app.models.entities import (
    Alert,
    AlertAcknowledgement,
    Asset,
    Camera,
    ConstructionTask,
    Device,
    MaintenanceOrder,
    NetworkMeasurement,
    ProgressRecord,
    Report,
    SafetyIncident,
    Telemetry,
    VideoStream,
)
from app.schemas.common import (
    AlertActionRequest,
    DeviceCreate,
    MaintenanceCreate,
    NetworkOptimizeRequest,
    ReportCreateRequest,
    SafetyIncidentCreate,
    SafetyReviewRequest,
    TaskProgressUpdate,
    TelemetryIngestRequest,
)
from app.services.anomaly import score_equipment_telemetry
from app.services.fusion import fuse_asset_observation
from app.services.network_optimizer import (
    NetworkState,
    compare_all_strategies,
    decide_transmission,
    get_imt2020_comparison_matrix,
    run_ablation_study,
    simulate_link_trace,
)
from app.services.report_generator import generate_csv_bytes, generate_pdf_bytes

router = APIRouter(prefix="/projects/{project_id}", tags=["Operations"])


# ---------------- Progress ----------------

@router.get("/progress")
def get_progress(ctx=Depends(require_project_permission("progress:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id).order_by(ConstructionTask.wbs_code)).scalars().all()
    total_w = sum(t.weight for t in tasks) or 1.0
    planned = sum(t.weight * t.planned_pct for t in tasks) / total_w
    actual = sum(t.weight * t.actual_pct for t in tasks) / total_w
    return {
        "summary": {
            "total_weight": round(total_w, 2),
            "planned_weighted_pct": round(planned, 1),
            "actual_weighted_pct": round(actual, 1),
            "variance_pct": round(actual - planned, 1),
            "formula": "sum(verified completed component weights) / sum(total planned component weights)",
        },
        "tasks": [
            {
                "id": t.id, "wbs_code": t.wbs_code, "title": t.title, "weight": t.weight,
                "planned_pct": t.planned_pct, "actual_pct": t.actual_pct, "status": t.status,
                "asset_id": t.asset_id, "floor_id": t.floor_id,
                "planned_start": t.planned_start.isoformat() if t.planned_start else None,
                "planned_end": t.planned_end.isoformat() if t.planned_end else None,
            }
            for t in tasks
        ],
    }


@router.post("/progress/{task_id}")
def submit_progress(task_id: str, payload: TaskProgressUpdate, ctx=Depends(require_project_permission("progress:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    task = db.get(ConstructionTask, task_id)
    if not task or task.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Task not found.")
    rec = ProgressRecord(
        project_id=proj.id, task_id=task.id, submitted_by=user.id,
        reported_pct=payload.reported_pct, verification_status="PENDING", note=payload.note,
    )
    db.add(rec)
    record_audit(db, "PROGRESS_SUBMITTED", "task", task.id, user.id, proj.organization_id, proj.id, details={"reported_pct": payload.reported_pct})
    db.commit()
    return {"id": rec.id, "status": "PENDING", "reported_pct": payload.reported_pct}


@router.post("/progress/{task_id}/verify")
def verify_progress(task_id: str, payload: TaskProgressUpdate, ctx=Depends(require_project_permission("progress:verify")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    task = db.get(ConstructionTask, task_id)
    if not task or task.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Task not found.")
    task.actual_pct = payload.reported_pct
    task.status = "COMPLETED" if payload.reported_pct >= 100 else ("DELAYED" if payload.reported_pct + 5 < task.planned_pct else "IN_PROGRESS")
    rec = ProgressRecord(
        project_id=proj.id, task_id=task.id, submitted_by=user.id, verified_by=user.id,
        reported_pct=payload.reported_pct, verification_status="APPROVED", note=payload.note,
    )
    db.add(rec)
    if task.asset_id:
        asset = db.get(Asset, task.asset_id)
        if asset:
            asset.completion_pct = payload.reported_pct
            fuse_asset_observation(db, asset=asset, status=task.status if task.status != "IN_PROGRESS" else "UNDER_CONSTRUCTION",
                                   source="MANUAL_VERIFIED", confidence=1.0, quality_flag="VERIFIED",
                                   payload={"actual_pct": payload.reported_pct, "verified_by": user.email}, event_type="PROGRESS_VERIFIED")
    record_audit(db, "PROGRESS_VERIFIED", "task", task.id, user.id, proj.organization_id, proj.id, details={"actual_pct": payload.reported_pct})
    db.commit()
    return {"task_id": task.id, "actual_pct": task.actual_pct, "status": task.status}


# ---------------- Safety Incidents ----------------

@router.get("/safety")
def list_safety(ctx=Depends(require_project_permission("safety:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    items = db.execute(select(SafetyIncident).where(SafetyIncident.project_id == proj.id).order_by(desc(SafetyIncident.detected_at))).scalars().all()
    assets = {a.id: a.asset_code for a in db.execute(select(Asset).where(Asset.project_id == proj.id)).scalars().all()}
    return [
        {
            "id": i.id, "incident_type": i.incident_type, "severity": i.severity, "status": i.status,
            "asset_code": assets.get(i.asset_id or "", "UNMAPPED"), "description": i.description,
            "confidence": i.confidence, "data_source": i.data_source,
            "resolution_notes": i.resolution_notes,
            "detected_at": i.detected_at.isoformat(),
            "resolved_at": i.resolved_at.isoformat() if i.resolved_at else None,
        }
        for i in items
    ]


@router.post("/safety", status_code=201)
def create_safety_incident(payload: SafetyIncidentCreate, ctx=Depends(require_project_permission("safety:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    inc = SafetyIncident(
        organization_id=proj.organization_id, project_id=proj.id,
        asset_id=payload.asset_id, camera_id=payload.camera_id,
        incident_type=payload.incident_type, severity=payload.severity,
        status="PENDING_REVIEW", description=payload.description,
        confidence=payload.confidence, data_source=payload.data_source,
    )
    db.add(inc)
    db.flush()
    db.add(Alert(
        organization_id=proj.organization_id, project_id=proj.id, asset_id=payload.asset_id,
        category="SAFETY", severity=payload.severity,
        title=f"{payload.incident_type} ({payload.data_source}) — Pending review",
        message=payload.description or "Requires human verification by Safety Officer.",
        status="OPEN",
    ))
    record_audit(db, "SAFETY_INCIDENT_CREATED", "safety_incident", inc.id, user.id, proj.organization_id, proj.id)
    db.commit()
    return {"id": inc.id, "status": inc.status}


@router.post("/safety/{incident_id}/review")
def review_safety_incident(incident_id: str, payload: SafetyReviewRequest, ctx=Depends(require_project_permission("safety:review")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    inc = db.get(SafetyIncident, incident_id)
    if not inc or inc.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Incident not found.")
    inc.status = payload.status
    inc.reviewer_id = user.id
    inc.resolution_notes = payload.resolution_notes
    if payload.status in ("RESOLVED", "FALSE_POSITIVE"):
        inc.resolved_at = datetime.now(timezone.utc)
    record_audit(db, "SAFETY_INCIDENT_REVIEWED", "safety_incident", inc.id, user.id, proj.organization_id, proj.id, details={"new_status": payload.status})
    db.commit()
    return {"id": inc.id, "status": inc.status, "resolved_at": inc.resolved_at.isoformat() if inc.resolved_at else None}


# ---------------- Equipment & Anomaly ----------------

@router.get("/equipment")
def list_equipment(ctx=Depends(require_project_permission("equipment:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    assets = db.execute(select(Asset).where(Asset.project_id == proj.id, Asset.category.in_(["CRANE", "EXCAVATOR", "VEHICLE", "ELECTRICAL", "MEP"]))).scalars().all()
    orders = db.execute(select(MaintenanceOrder).where(MaintenanceOrder.project_id == proj.id).order_by(desc(MaintenanceOrder.created_at))).scalars().all()
    result = []
    for a in assets:
        trows = db.execute(select(Telemetry).where(Telemetry.asset_id == a.id).order_by(desc(Telemetry.recorded_at)).limit(30)).scalars().all()
        tdicts = [
            {"temperature_c": t.temperature_c, "vibration_mms": t.vibration_mms, "current_a": t.current_a, "voltage_v": t.voltage_v}
            for t in reversed(trows)
        ]
        anom = score_equipment_telemetry(tdicts)
        result.append({
            "id": a.id, "asset_code": a.asset_code, "name": a.name, "category": a.category, "status": a.status,
            "latest_telemetry": tdicts[-1] if tdicts else None,
            "anomaly": anom,
        })
    return {
        "equipment": result,
        "maintenance_orders": [
            {"id": o.id, "asset_id": o.asset_id, "title": o.title, "priority": o.priority, "status": o.status, "anomaly_score": o.anomaly_score, "notes": o.notes, "created_at": o.created_at.isoformat()}
            for o in orders
        ],
    }


@router.post("/equipment/maintenance", status_code=201)
def create_maintenance(payload: MaintenanceCreate, ctx=Depends(require_project_permission("equipment:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    asset = db.get(Asset, payload.asset_id)
    if not asset or asset.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Asset not found in project.")
    mo = MaintenanceOrder(organization_id=proj.organization_id, project_id=proj.id, asset_id=asset.id, title=payload.title, priority=payload.priority, notes=payload.notes)
    db.add(mo)
    record_audit(db, "MAINTENANCE_ORDER_CREATED", "maintenance_order", mo.id, user.id, proj.organization_id, proj.id)
    db.commit()
    return {"id": mo.id, "status": mo.status}


# ---------------- IoT Devices & Telemetry ----------------

@router.get("/devices")
def list_devices(ctx=Depends(require_project_permission("iot:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    devs = db.execute(select(Device).where(Device.project_id == proj.id)).scalars().all()
    assets = {a.id: a.asset_code for a in db.execute(select(Asset).where(Asset.project_id == proj.id)).scalars().all()}
    return [
        {
            "id": d.id, "device_code": d.device_code, "name": d.name,
            "asset_code": assets.get(d.asset_id or "", None), "device_type": d.device_type,
            "connectivity": d.connectivity, "status": d.status, "battery_pct": d.battery_pct,
            "data_source": d.data_source, "calibration": d.calibration_json,
            "last_seen_at": d.last_seen_at.isoformat() if d.last_seen_at else None,
        }
        for d in devs
    ]


@router.post("/devices", status_code=201)
def create_device(payload: DeviceCreate, ctx=Depends(require_project_permission("iot:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    if db.execute(select(Device).where(Device.device_code == payload.device_code)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Device code already registered.")
    d = Device(
        organization_id=proj.organization_id, project_id=proj.id, asset_id=payload.asset_id,
        device_code=payload.device_code, name=payload.name, device_type=payload.device_type,
        connectivity=payload.connectivity, auth_token_hash=hash_token(f"dev-{payload.device_code}"),
        data_source=payload.data_source, status="OFFLINE",
    )
    db.add(d)
    record_audit(db, "DEVICE_REGISTERED", "device", d.id, user.id, proj.organization_id, proj.id)
    db.commit()
    return {"id": d.id, "device_code": d.device_code}


@router.get("/telemetry")
def list_telemetry(device_code: str | None = None, limit: int = 80, ctx=Depends(require_project_permission("iot:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    q = select(Telemetry).where(Telemetry.project_id == proj.id)
    if device_code:
        dev = db.execute(select(Device).where(Device.device_code == device_code, Device.project_id == proj.id)).scalar_one_or_none()
        if not dev:
            return []
        q = q.where(Telemetry.device_id == dev.id)
    rows = db.execute(q.order_by(desc(Telemetry.recorded_at)).limit(min(limit, 300))).scalars().all()
    dev_codes = {d.id: d.device_code for d in db.execute(select(Device).where(Device.project_id == proj.id)).scalars().all()}
    return [
        {
            "id": t.id, "device_code": dev_codes.get(t.device_id, ""), "sequence_num": t.sequence_num,
            "temperature_c": t.temperature_c, "humidity_pct": t.humidity_pct,
            "vibration_mms": t.vibration_mms, "current_a": t.current_a,
            "voltage_v": t.voltage_v, "battery_pct": t.battery_pct,
            "connection_quality": t.connection_quality, "data_source": t.data_source,
            "recorded_at": t.recorded_at.isoformat(),
        }
        for t in reversed(rows)
    ]


@router.post("/telemetry", status_code=201)
def ingest_telemetry(payload: TelemetryIngestRequest, ctx=Depends(require_project_permission("telemetry:ingest")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    dev = db.execute(select(Device).where(Device.device_code == payload.device_code, Device.project_id == proj.id)).scalar_one_or_none()
    if not dev:
        raise HTTPException(status_code=404, detail="Device not found in project.")
    now = payload.recorded_at or datetime.now(timezone.utc)
    rec = Telemetry(
        organization_id=proj.organization_id, project_id=proj.id, device_id=dev.id, asset_id=dev.asset_id,
        sequence_num=payload.sequence_num, temperature_c=payload.temperature_c, humidity_pct=payload.humidity_pct,
        vibration_mms=payload.vibration_mms, current_a=payload.current_a, voltage_v=payload.voltage_v,
        light_lux=payload.light_lux, battery_pct=payload.battery_pct, connection_quality=payload.connection_quality,
        data_source=payload.data_source, recorded_at=now,
    )
    db.add(rec)
    dev.last_seen_at = now
    dev.status = "ONLINE"
    if payload.battery_pct is not None:
        dev.battery_pct = payload.battery_pct

    fused_status = "NORMAL"
    applied = False
    if dev.asset_id:
        asset = db.get(Asset, dev.asset_id)
        if asset:
            vib = payload.vibration_mms or 0.0
            tmp = payload.temperature_c or 0.0
            fused_status = "CRITICAL" if (vib >= 9.0 or tmp >= 70.0) else ("WARNING" if (vib >= 6.0 or tmp >= 55.0) else "NORMAL")
            if fused_status in ("WARNING", "CRITICAL"):
                dev.status = "WARNING"
            st, applied = fuse_asset_observation(
                db, asset=asset, status=fused_status,
                source="IOT_REAL" if payload.data_source == "REAL" else "IOT_SIMULATED",
                confidence=0.92, quality_flag=payload.data_source,
                payload={"temperature_c": payload.temperature_c, "vibration_mms": payload.vibration_mms, "current_a": payload.current_a},
                observed_at=now, sequence_num=payload.sequence_num,
                idempotency_key=payload.idempotency_key, event_type="TELEMETRY_UPDATE",
            )
            ws_manager.broadcast_sync(proj.id, {
                "type": "ASSET_STATE_UPDATED",
                "asset_code": asset.asset_code,
                "status": st.status,
                "source": payload.data_source,
                "timestamp": now.isoformat(),
            })
    db.commit()
    return {"id": rec.id, "device_code": dev.device_code, "fused_status": fused_status, "applied": applied}


# ---------------- Cameras ----------------

@router.get("/cameras")
def list_cameras(ctx=Depends(require_project_permission("camera:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    cams = db.execute(select(Camera).where(Camera.project_id == proj.id)).scalars().all()
    streams = {s.camera_id: s for s in db.execute(select(VideoStream)).scalars().all()}
    return [
        {
            "id": c.id, "camera_code": c.camera_code, "name": c.name, "zone_name": c.zone_name,
            "is_calibrated": c.is_calibrated, "status": c.status, "retention_days": c.retention_days,
            "position": {"x": c.pos_x, "y": c.pos_y, "z": c.pos_z},
            "stream": {
                "protocol": streams[c.id].protocol,
                "endpoint_url": streams[c.id].endpoint_url,
                "target_bitrate_kbps": streams[c.id].target_bitrate_kbps,
                "target_fps": streams[c.id].target_fps,
                "resolution": streams[c.id].resolution,
                "status": streams[c.id].status,
            } if c.id in streams else None,
        }
        for c in cams
    ]


# ---------------- Alerts ----------------

@router.get("/alerts")
def list_alerts(ctx=Depends(require_project_permission("alerts:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    alerts = db.execute(select(Alert).where(Alert.project_id == proj.id).order_by(desc(Alert.created_at))).scalars().all()
    return [
        {
            "id": a.id, "category": a.category, "severity": a.severity, "title": a.title,
            "message": a.message, "status": a.status, "created_at": a.created_at.isoformat(),
            "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
        }
        for a in alerts
    ]


@router.post("/alerts/{alert_id}/action")
def act_on_alert(alert_id: str, payload: AlertActionRequest, ctx=Depends(require_project_permission("alerts:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    alert = db.get(Alert, alert_id)
    if not alert or alert.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Alert not found.")
    if payload.action == "ACKNOWLEDGE":
        alert.status = "ACKNOWLEDGED"
    else:
        alert.status = "RESOLVED"
        alert.resolved_at = datetime.now(timezone.utc)
    db.add(AlertAcknowledgement(alert_id=alert.id, user_id=user.id, note=payload.note))
    record_audit(db, f"ALERT_{payload.action}", "alert", alert.id, user.id, proj.organization_id, proj.id)
    db.commit()
    return {"id": alert.id, "status": alert.status}


# ---------------- 5G Network Intelligence ----------------

@router.get("/network")
def get_network_metrics(ctx=Depends(require_project_permission("network:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    rows = db.execute(select(NetworkMeasurement).where(NetworkMeasurement.project_id == proj.id).order_by(desc(NetworkMeasurement.measured_at)).limit(40)).scalars().all()
    return [
        {
            "id": r.id, "profile": r.profile, "mode": r.mode, "rtt_ms": r.rtt_ms,
            "uplink_mbps": r.uplink_mbps, "downlink_mbps": r.downlink_mbps,
            "packet_loss_pct": r.packet_loss_pct, "jitter_ms": r.jitter_ms,
            "twin_sync_delay_ms": r.twin_sync_delay_ms, "edge_inference_ms": r.edge_inference_ms,
            "stream_bitrate_kbps": r.stream_bitrate_kbps, "stream_fps": r.stream_fps,
            "measured_at": r.measured_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/network/optimize")
def optimize_transmission(payload: NetworkOptimizeRequest, ctx=Depends(require_project_permission("network:read"))):
    state = NetworkState(**payload.model_dump())
    return {
        "mode": "SIMULATED_POLICY_DECISION",
        "input": payload.model_dump(),
        "decision": decide_transmission(state, "LYAPUNOV_SEMANTIC"),
    }


@router.post("/network/compare")
def compare_transmission_strategies(payload: NetworkOptimizeRequest, ctx=Depends(require_project_permission("network:read"))):
    state = NetworkState(**payload.model_dump())
    return {
        "mode": "SIMULATED_ANALYTICAL_COMPARISON",
        "disclaimer": "Analytical simulation outputs for reproducible baseline evaluation — NOT commercial 5G field measurements.",
        "input": payload.model_dump(),
        "results": compare_all_strategies(state),
    }


@router.get("/network/simulate-trace")
def get_simulated_link_trace(
    n_slots: int = 120,
    seed: int = 42,
    scenario: str = "CRANE_HANDOVER_5G_4G",
    ctx=Depends(require_project_permission("network:read")),
):
    return simulate_link_trace(n_slots=min(max(n_slots, 30), 240), seed=seed, scenario=scenario)


@router.get("/network/imt2020-matrix")
def get_imt2020_matrix(ctx=Depends(require_project_permission("network:read"))):
    return get_imt2020_comparison_matrix()


@router.get("/network/ablation")
def get_network_ablation(ctx=Depends(require_project_permission("network:read"))):
    return {
        "data_mode": "SIMULATED",
        "ablation": run_ablation_study(seeds=[42, 101, 2026, 777, 999], n_slots=120),
    }


# ---------------- Reports ----------------

@router.get("/reports")
def list_reports(ctx=Depends(require_project_permission("reports:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    reps = db.execute(select(Report).where(Report.project_id == proj.id).order_by(desc(Report.created_at))).scalars().all()
    return [
        {
            "id": r.id, "report_type": r.report_type, "title": r.title,
            "file_format": r.file_format, "summary": r.summary_json, "created_at": r.created_at.isoformat(),
        }
        for r in reps
    ]


@router.post("/reports", status_code=201)
def create_report(payload: ReportCreateRequest, ctx=Depends(require_project_permission("reports:export")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id)).scalars().all()
    incidents = db.execute(select(SafetyIncident).where(SafetyIncident.project_id == proj.id)).scalars().all()
    tot_w = sum(t.weight for t in tasks) or 1.0
    actual_pct = sum(t.weight * t.actual_pct for t in tasks) / tot_w
    summary = {
        "project_code": proj.code,
        "tasks_count": len(tasks),
        "weighted_progress_pct": round(actual_pct, 1),
        "incidents_count": len(incidents),
        "incidents_pending": sum(1 for i in incidents if i.status == "PENDING_REVIEW"),
    }
    rep = Report(
        organization_id=proj.organization_id, project_id=proj.id,
        report_type=payload.report_type,
        title=payload.title or f"{proj.code} {payload.report_type} Report",
        file_format=payload.file_format, generated_by=user.id, summary_json=summary,
    )
    db.add(rep)
    record_audit(db, "REPORT_GENERATED", "report", rep.id, user.id, proj.organization_id, proj.id, details={"format": payload.file_format})
    db.commit()
    return {"id": rep.id, "title": rep.title, "file_format": rep.file_format, "summary": summary}


@router.get("/reports/{report_id}/download")
def download_report(report_id: str, ctx=Depends(require_project_permission("reports:export")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    rep = db.get(Report, report_id)
    if not rep or rep.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Report not found.")

    tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id)).scalars().all()
    headers = ["WBS", "Title", "Weight", "Planned %", "Actual %", "Status"]
    rows = [[t.wbs_code, t.title, t.weight, t.planned_pct, t.actual_pct, t.status] for t in tasks]

    if rep.file_format == "CSV":
        data = generate_csv_bytes(headers, rows)
        return Response(content=data, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{proj.code}_{rep.report_type}.csv"'})
    summary_pairs = [(k, str(v)) for k, v in (rep.summary_json or {}).items()]
    data = generate_pdf_bytes(rep.title, f"Project: {proj.name} ({proj.code})", summary_pairs, headers, rows)
    return Response(content=data, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{proj.code}_{rep.report_type}.pdf"'})
