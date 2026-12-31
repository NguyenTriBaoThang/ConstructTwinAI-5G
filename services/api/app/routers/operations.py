"""Operational Endpoints: Progress, Safety, Equipment/Anomaly, IoT, Cameras, Alerts, 5G Network & Reports."""
from __future__ import annotations

import csv
import io
import json
import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.database import get_db
from app.core.rbac import get_user_permissions_for_role_names, require_project_permission
from app.core.security import hash_token
from app.core.websocket import ws_manager
from app.models.entities import (
    Alert,
    AlertAcknowledgement,
    Asset,
    Camera,
    ConstructionTask,
    Device,
    HttpProbeRun,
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
from app.services.cv_detector import benchmark_cv_backends, get_cv_runtime_status, run_real_frame_detection
from app.services.fusion import fuse_asset_observation
from app.services.handover_5g import compute_iot_energy_budget, simulate_5g_walk_handover
from app.services.http_probe import (
    CAMPAIGN_PATTERN, HISTORY_LIMIT, ProbeSubmission, endpoint_scope, network_history, probe_result,
)
from app.services.mec_offloading import compute_mec_pareto_frontier
from app.services.network_optimizer import (
    NetworkState,
    allocate_5g_slices,
    compare_all_strategies,
    decide_transmission,
    get_imt2020_comparison_matrix,
    run_ablation_study,
    run_statistical_significance_study,
    simulate_link_trace,
)
from app.services.report_generator import generate_csv_bytes, generate_pdf_bytes
from app.services.rf_3gpp_38901 import compute_3gpp_uma_link, generate_site_rf_heatmap
from app.services.visual_change import compare_site_photos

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


@router.get("/progress/records")
def list_progress_records(ctx=Depends(require_project_permission("progress:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    recs = db.execute(select(ProgressRecord).where(ProgressRecord.project_id == proj.id).order_by(desc(ProgressRecord.recorded_at)).limit(40)).scalars().all()
    tmap = {t.id: t.wbs_code for t in db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id)).scalars().all()}
    return [
        {
            "id": r.id, "task_id": r.task_id, "wbs_code": tmap.get(r.task_id, ""),
            "reported_pct": r.reported_pct, "verification_status": r.verification_status,
            "note": r.note, "recorded_at": r.recorded_at.isoformat(),
        }
        for r in recs
    ]


@router.post("/progress/compare-photos")
async def compare_progress_photos(
    before_file: UploadFile = File(...),
    after_file: UploadFile = File(...),
    ctx=Depends(require_project_permission("progress:read")),
):
    b1 = await before_file.read()
    b2 = await after_file.read()
    if len(b1) > 10 * 1024 * 1024 or len(b2) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Each image must be under 10 MB.")
    try:
        return compare_site_photos(b1, b2)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Image comparison failed: {exc}")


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
    verified_asset_code: str | None = None
    if task.asset_id:
        asset = db.get(Asset, task.asset_id)
        if asset:
            verified_asset_code = asset.asset_code
            asset.completion_pct = payload.reported_pct
            fuse_asset_observation(db, asset=asset, status=task.status if task.status != "IN_PROGRESS" else "UNDER_CONSTRUCTION",
                                   source="MANUAL_VERIFIED", confidence=1.0, quality_flag="VERIFIED",
                                   payload={"actual_pct": payload.reported_pct, "verified_by": user.email}, event_type="PROGRESS_VERIFIED")
    record_audit(db, "PROGRESS_VERIFIED", "task", task.id, user.id, proj.organization_id, proj.id, details={"actual_pct": payload.reported_pct})
    db.commit()
    if verified_asset_code:
        ws_manager.broadcast_sync(proj.id, {
            "type": "PROGRESS_VERIFIED",
            "asset_code": verified_asset_code,
            "actual_pct": payload.reported_pct,
            "status": task.status,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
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
    ws_manager.broadcast_sync(proj.id, {
        "type": "SAFETY_INCIDENT_CREATED",
        "incident_id": inc.id,
        "incident_type": inc.incident_type,
        "severity": inc.severity,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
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
    ws_manager.broadcast_sync(proj.id, {
        "type": "SAFETY_INCIDENT_REVIEWED",
        "incident_id": inc.id,
        "status": inc.status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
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
    ws_event_payload: dict | None = None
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
            ws_event_payload = {
                "type": "ASSET_STATE_UPDATED",
                "asset_code": asset.asset_code,
                "trace_id": payload.trace_id,
                "status": st.status if st else asset.status,
                "source": payload.data_source,
                "timestamp": now.isoformat(),
            }
    db.commit()
    if applied and ws_event_payload is not None:
        ws_manager.broadcast_sync(proj.id, ws_event_payload)
    return {"id": rec.id, "device_code": dev.device_code, "fused_status": fused_status, "applied": applied}


@router.post("/telemetry/import-csv", status_code=201)
async def import_telemetry_csv(
    file: UploadFile = File(...),
    ctx=Depends(require_project_permission("telemetry:ingest")),
    db: Session = Depends(get_db),
):
    user, proj, _r = ctx
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV exceeds 5 MB limit.")
    try:
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid UTF-8 CSV: {exc}")

    devices = {d.device_code: d for d in db.execute(select(Device).where(Device.project_id == proj.id)).scalars().all()}
    imported, duplicates, skipped = 0, 0, 0
    for idx, row in enumerate(reader, start=1):
        dcode = (row.get("device_code") or "").strip()
        dev = devices.get(dcode)
        if not dev:
            skipped += 1
            continue
        seq = int(float(row["sequence_num"])) if row.get("sequence_num") else idx
        src = (row.get("data_source") or "REAL").strip().upper()
        if src not in ("REAL", "SIMULATED"):
            src = "REAL"
        idem = row.get("idempotency_key") or f"csv:{file.filename}:{dcode}:{seq}"
        now = datetime.now(timezone.utc)
        rec = Telemetry(
            organization_id=proj.organization_id, project_id=proj.id, device_id=dev.id, asset_id=dev.asset_id,
            sequence_num=seq,
            temperature_c=float(row["temperature_c"]) if row.get("temperature_c") else None,
            humidity_pct=float(row["humidity_pct"]) if row.get("humidity_pct") else None,
            vibration_mms=float(row["vibration_mms"]) if row.get("vibration_mms") else None,
            current_a=float(row["current_a"]) if row.get("current_a") else None,
            voltage_v=float(row["voltage_v"]) if row.get("voltage_v") else None,
            data_source=src, recorded_at=now,
        )
        db.add(rec)
        dev.last_seen_at = now
        dev.status = "ONLINE"
        dev.data_source = src
        if dev.asset_id:
            asset = db.get(Asset, dev.asset_id)
            if asset:
                vib = rec.vibration_mms or 0.0
                tmp = rec.temperature_c or 0.0
                st = "CRITICAL" if (vib >= 9.0 or tmp >= 70.0) else ("WARNING" if (vib >= 6.0 or tmp >= 55.0) else "NORMAL")
                _s, applied = fuse_asset_observation(
                    db, asset=asset, status=st,
                    source="IOT_REAL" if src == "REAL" else "IOT_SIMULATED",
                    confidence=0.95, quality_flag=src,
                    payload={"temperature_c": rec.temperature_c, "vibration_mms": rec.vibration_mms, "csv_file": file.filename},
                    observed_at=now, sequence_num=seq, idempotency_key=idem, event_type="CSV_IMPORT",
                )
                if applied:
                    imported += 1
                else:
                    duplicates += 1
        else:
            imported += 1
    record_audit(db, "TELEMETRY_CSV_IMPORTED", "project", proj.id, user.id, proj.organization_id, proj.id, details={"filename": file.filename, "imported": imported, "duplicates": duplicates, "skipped": skipped})
    db.commit()
    return {"filename": file.filename, "imported": imported, "duplicates_suppressed": duplicates, "skipped_unknown_device": skipped}


# ---------------- REAL Computer Vision Frame / Webcam Detection ----------------

@router.get("/cv/status")
def cv_runtime_status(ctx=Depends(require_project_permission("camera:read"))):
    return get_cv_runtime_status()


@router.post("/cv/detect")
async def cv_detect_frame(
    file: UploadFile = File(...),
    camera_key: str = Form(default="webcam-live"),
    zone_polygon_json: str = Form(default=""),
    create_incident_on_intrusion: bool = Form(default=False),
    preferred_backend: str = Form(default="auto"),
    conf_threshold: float = Form(default=0.28),
    ctx=Depends(require_project_permission("camera:read")),
    db: Session = Depends(get_db),
):
    user, proj, _r = ctx
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image frame exceeds 10 MB.")
    poly = None
    if zone_polygon_json.strip():
        try:
            parsed = json.loads(zone_polygon_json)
            if isinstance(parsed, list) and len(parsed) >= 3:
                poly = [(float(p[0]), float(p[1])) for p in parsed]
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid zone_polygon_json.")

    try:
        res = run_real_frame_detection(
            raw,
            camera_key=f"{proj.id}:{camera_key}",
            zone_polygon_norm=poly,
            conf_threshold=min(max(conf_threshold, 0.12), 0.90),
            preferred_backend=preferred_backend,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    created_incident_id = None
    if create_incident_on_intrusion and res.get("zone_intrusions"):
        top = res["zone_intrusions"][0]
        inc = SafetyIncident(
            organization_id=proj.organization_id, project_id=proj.id,
            incident_type="ZONE_INTRUSION", severity="HIGH", status="PENDING_REVIEW",
            description=f"[REAL_CV] Person track #{top['track_id']} detected inside configured restricted polygon via {res['backend']}. Requires Safety Officer verification.",
            confidence=top["confidence"], data_source="REAL",
        )
        db.add(inc)
        db.flush()
        db.add(Alert(
            organization_id=proj.organization_id, project_id=proj.id,
            category="SAFETY", severity="HIGH",
            title=f"Zone Intrusion Detected (REAL_CV, track #{top['track_id']})",
            message=inc.description, status="OPEN",
        ))
        record_audit(db, "REAL_CV_INCIDENT_CREATED", "safety_incident", inc.id, user.id, proj.organization_id, proj.id)
        db.commit()
        created_incident_id = inc.id

    res["created_incident_id"] = created_incident_id
    return res


@router.post("/cv/benchmark")
async def cv_benchmark_frame(
    file: UploadFile = File(...),
    conf_threshold: float = Form(default=0.25),
    ctx=Depends(require_project_permission("camera:read")),
):
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image frame exceeds 10 MB.")
    try:
        return benchmark_cv_backends(raw, conf_threshold=min(max(conf_threshold, 0.12), 0.90))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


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
    return network_history(db, proj.id)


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


class RealProbeRecord(BaseModel):
    profile: str = Field(default="REAL_BROWSER_LINK", pattern=r"^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$")
    rtt_ms: float = Field(..., ge=0.05, le=10000.0)
    uplink_mbps: float = Field(..., ge=0.01, le=5000.0)
    downlink_mbps: float = Field(..., gt=0.0, le=5000.0)
    packet_loss_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    jitter_ms: float = Field(default=0.0, ge=0.0, le=5000.0)


PROBE_HEADERS = {"Cache-Control": "no-store, no-transform"}
MAX_PROBE_BYTES = 1024 * 1024


@router.get("/network/probe-ping")
def probe_ping(size_kb: int = Query(0, ge=0, le=1024), ctx=Depends(require_project_permission("network:read"))):
    if size_kb > 0:
        return Response(content=os.urandom(size_kb * 1024), media_type="application/octet-stream", headers=PROBE_HEADERS)
    return JSONResponse({"ts": datetime.now(timezone.utc).isoformat()}, headers=PROBE_HEADERS)


@router.post("/network/probe-upload")
async def probe_upload(request: Request, ctx=Depends(require_project_permission("network:read"))):
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_PROBE_BYTES:
            raise HTTPException(413, "Maximum upload is 1 MiB.")
    if not size:
        raise HTTPException(400, "Missing probe payload.")
    return JSONResponse({"received_bytes": size, "ts": datetime.now(timezone.utc).isoformat()}, headers=PROBE_HEADERS)


def _probe_target(request: Request) -> tuple[str, str]:
    host = request.url.hostname or ""
    if not host or len(host) > 253:
        raise HTTPException(400, "Invalid probe host.")
    endpoint = f"[{host}]" if ":" in host else host
    if request.url.port:
        endpoint += f":{request.url.port}"
    return endpoint, endpoint_scope(host)


@router.get("/network/probe-runs")
def list_probe_runs(request: Request, campaign: str = Query(..., pattern=CAMPAIGN_PATTERN),
                    ctx=Depends(require_project_permission("network:read")), db: Session = Depends(get_db)):
    _, project, roles = ctx
    endpoint, scope = _probe_target(request)
    runs = db.scalars(
        select(HttpProbeRun).where(HttpProbeRun.project_id == project.id,
                                  HttpProbeRun.endpoint == endpoint, HttpProbeRun.campaign == campaign)
        .order_by(HttpProbeRun.measured_at.desc()).limit(HISTORY_LIMIT + 1)
    ).all()
    return {
        "endpoint": endpoint, "scope": scope, "campaign": campaign,
        "can_write": "network:write" in get_user_permissions_for_role_names(roles),
        "truncated": len(runs) > HISTORY_LIMIT,
        "runs": [probe_result(row) for row in runs[:HISTORY_LIMIT]],
    }


@router.post("/network/probe-runs", status_code=201)
def save_probe_run(payload: ProbeSubmission, request: Request,
                   ctx=Depends(require_project_permission("network:write")), db: Session = Depends(get_db)):
    user, project, _ = ctx
    endpoint, scope = _probe_target(request)
    profile = scope if scope != "UNVERIFIED" else payload.profile
    if scope == "UNVERIFIED" and profile in ("LOOPBACK", "LAN"):
        raise HTTPException(422, "Profile does not match API target.")
    run = HttpProbeRun(project_id=project.id, campaign=payload.campaign, endpoint=endpoint,
                       profile=profile, samples=payload.samples.model_dump())
    db.add(run)
    db.flush()
    record_audit(db, "HTTP_PROBE_RECORDED", "http_probe_run", run.id, user.id,
                 project.organization_id, project.id, details={"profile": profile, "campaign": run.campaign})
    db.commit()
    return probe_result(run)


@router.post("/network/probe-record", status_code=201)
def record_real_probe(payload: RealProbeRecord, request: Request, ctx=Depends(require_project_permission("network:write")), db: Session = Depends(get_db)):
    """Compatibility endpoint for client-reported summaries, excluded from field comparisons."""
    user, proj, _r = ctx
    st = NetworkState(
        bandwidth_mbps=payload.uplink_mbps,
        rtt_ms=payload.rtt_ms,
        packet_loss_pct=payload.packet_loss_pct,
        jitter_ms=payload.jitter_ms,
        event_severity="HIGH",
        asset_importance=0.9,
    )
    decision = decide_transmission(st, "LYAPUNOV_SEMANTIC")
    m = NetworkMeasurement(
        organization_id=proj.organization_id,
        project_id=proj.id,
        profile=payload.profile,
        mode="MEASURED",
        rtt_ms=round(payload.rtt_ms, 2),
        uplink_mbps=round(payload.uplink_mbps, 2),
        downlink_mbps=round(payload.downlink_mbps, 2),
        packet_loss_pct=round(payload.packet_loss_pct, 2),
        jitter_ms=round(payload.jitter_ms, 2),
    )
    db.add(m)
    db.flush()
    record_audit(db, "REAL_NETWORK_PROBE_RECORDED", "network_measurement", m.id, user.id, proj.organization_id, proj.id, ip_address=request.client.host if request.client else None, details={"rtt_ms": m.rtt_ms, "uplink_mbps": m.uplink_mbps})
    db.commit()
    return {"id": m.id, "mode": "MEASURED", "source": "CLIENT_SUMMARY", "rtt_ms": m.rtt_ms,
            "uplink_mbps": m.uplink_mbps, "jitter_ms": m.jitter_ms,
            "decision_mode": "SIMULATED_POLICY_DECISION", "lyapunov_decision": decision}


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
def create_report(payload: ReportCreateRequest, request: Request, ctx=Depends(require_project_permission("reports:export")), db: Session = Depends(get_db)):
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
    record_audit(db, "REPORT_GENERATED", "report", rep.id, user.id, proj.organization_id, proj.id, ip_address=request.client.host if request.client else None, details={"format": payload.file_format})
    db.commit()
    return {"id": rep.id, "title": rep.title, "file_format": rep.file_format, "summary": summary}


class SliceAllocationRequest(BaseModel):
    total_uplink_mbps: float = Field(..., gt=0.1, le=2000.0)
    mmtc_sensor_count: int = Field(default=120, ge=0, le=10000)
    active_urllc_alerts: int = Field(default=2, ge=0, le=50)
    urllc_copies: int = Field(default=3, ge=1, le=5)
    mmtc_delta_encoding: bool = True


@router.post("/network/allocate-slices")
def allocate_network_slices(payload: SliceAllocationRequest, ctx=Depends(require_project_permission("network:read"))):
    return allocate_5g_slices(
        total_uplink_mbps=payload.total_uplink_mbps,
        mmtc_sensor_count=payload.mmtc_sensor_count,
        active_urllc_alerts=payload.active_urllc_alerts,
        urllc_copies=payload.urllc_copies,
        mmtc_delta_encoding=payload.mmtc_delta_encoding,
    )


@router.get("/network/significance")
def get_network_significance(
    n_seeds: int = 20,
    scenario: str = "CRANE_HANDOVER_5G_4G",
    ctx=Depends(require_project_permission("network:read")),
):
    return run_statistical_significance_study(n_seeds=n_seeds, n_slots=120, scenario=scenario)


@router.get("/network/rf-map")
def get_network_rf_map(
    band_key: str = "VNPT_N78_3750",
    elevation_m: float = 1.8,
    ctx=Depends(require_project_permission("network:read")),
):
    return generate_site_rf_heatmap(band_key=band_key, elevation_m=min(max(elevation_m, 1.5), 25.0))


@router.get("/network/rf-point")
def get_network_rf_point(
    x: float,
    y: float = 1.8,
    z: float = 0.0,
    band_key: str = "VNPT_N78_3750",
    ctx=Depends(require_project_permission("network:read")),
):
    return {
        "data_mode": "3GPP_SIMULATED",
        "point": [x, y, z],
        **compute_3gpp_uma_link((x, y, z), band_key=band_key),
    }


@router.get("/network/handover-walk")
def get_network_handover_walk(
    seed: int = 42,
    ctx=Depends(require_project_permission("network:read")),
):
    return simulate_5g_walk_handover(seed=seed, n_steps=80)


@router.get("/network/energy-budget")
def get_network_energy_budget(
    sensor_interval_s: float = 5.0,
    delta_suppression_pct: float = 72.0,
    ctx=Depends(require_project_permission("network:read")),
):
    return compute_iot_energy_budget(
        sensor_interval_s=min(max(sensor_interval_s, 1.0), 60.0),
        delta_suppression_pct=min(max(delta_suppression_pct, 0.0), 92.0),
    )


@router.get("/network/mec-pareto")
def get_network_mec_pareto(
    n_cameras: int = 4,
    fps: float = 5.0,
    rtt_ms: float = 18.0,
    edge_fast_ms: float = 34.0,
    edge_ppe_ms: float = 185.0,
    ctx=Depends(require_project_permission("network:read")),
):
    return compute_mec_pareto_frontier(
        n_cameras=min(max(n_cameras, 1), 16),
        fps=min(max(fps, 1.0), 30.0),
        rtt_ms=min(max(rtt_ms, 5.0), 250.0),
        edge_fast_ms=min(max(edge_fast_ms, 5.0), 500.0),
        edge_ppe_ms=min(max(edge_ppe_ms, 10.0), 1500.0),
    )


@router.get("/reports/{report_id}/download")
def download_report(report_id: str, ctx=Depends(require_project_permission("reports:export")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    rep = db.get(Report, report_id)
    if not rep or rep.project_id != proj.id:
        raise HTTPException(status_code=404, detail="Report not found.")

    if rep.report_type == "SAFETY":
        incs = db.execute(select(SafetyIncident).where(SafetyIncident.project_id == proj.id).order_by(desc(SafetyIncident.detected_at))).scalars().all()
        headers = ["Type", "Severity", "Status", "Source", "Conf", "Detected At"]
        rows = [[i.incident_type, i.severity, i.status, i.data_source, i.confidence or "-", i.detected_at.isoformat()[:19]] for i in incs]
    elif rep.report_type == "EQUIPMENT":
        orders = db.execute(select(MaintenanceOrder).where(MaintenanceOrder.project_id == proj.id).order_by(desc(MaintenanceOrder.created_at))).scalars().all()
        headers = ["Work Order", "Priority", "Status", "Anomaly Score", "Created At"]
        rows = [[o.title, o.priority, o.status, o.anomaly_score or "-", o.created_at.isoformat()[:19]] for o in orders]
    elif rep.report_type == "NETWORK":
        nets = network_history(db, proj.id)
        headers = ["Profile", "Source", "RTT ms", "UL Mbps", "DL Mbps", "Loss %"]
        rows = [[n["profile"], n["source"], n["rtt_ms"], n["uplink_mbps"], n["downlink_mbps"],
                 n["packet_loss_pct"] if n["packet_loss_pct"] is not None else "-"] for n in nets]
    elif rep.report_type == "DAILY":
        alerts = db.execute(select(Alert).where(Alert.project_id == proj.id).order_by(desc(Alert.created_at)).limit(30)).scalars().all()
        headers = ["Category", "Severity", "Status", "Title", "Created At"]
        rows = [[a.category, a.severity, a.status, a.title, a.created_at.isoformat()[:19]] for a in alerts]
    else:
        tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id).order_by(ConstructionTask.wbs_code)).scalars().all()
        headers = ["WBS", "Title", "Weight", "Planned %", "Actual %", "Status"]
        rows = [[t.wbs_code, t.title, t.weight, t.planned_pct, t.actual_pct, t.status] for t in tasks]

    if rep.file_format == "CSV":
        data = generate_csv_bytes(headers, rows)
        return Response(content=data, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{proj.code}_{rep.report_type}.csv"'})
    summary_pairs = [(k, str(v)) for k, v in (rep.summary_json or {}).items()]
    data = generate_pdf_bytes(rep.title, f"Project: {proj.name} ({proj.code})", summary_pairs, headers, rows)
    return Response(content=data, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{proj.code}_{rep.report_type}.pdf"'})
