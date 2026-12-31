"""Platform Routes: AI Registry, Experiments, RAG Assistant, Global Alerts, Admin, Health & WebSocket."""
from __future__ import annotations

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal, get_db
from app.core.rbac import (
    get_current_user,
    get_user_project_roles,
    require_global_permission,
    user_accessible_project_ids,
)
from app.core.security import decode_token
from app.core.websocket import ws_manager
from app.models.entities import (
    AIModel,
    Alert,
    AuditLog,
    ConstructionTask,
    Device,
    Experiment,
    ExperimentResult,
    ModelVersion,
    Organization,
    Project,
    Role,
    User,
)
from app.schemas.common import AssistantQueryRequest
from app.services.cv_detector import get_cv_runtime_status
from app.services.handover_5g import compute_iot_energy_budget, simulate_5g_walk_handover
from app.services.mec_offloading import compute_mec_pareto_frontier
from app.services.mqtt_bridge import mqtt_bridge
from app.services.network_optimizer import (
    NetworkState,
    allocate_5g_slices,
    compare_all_strategies,
    get_imt2020_comparison_matrix,
    run_ablation_study,
    run_statistical_significance_study,
    simulate_link_trace,
)
from app.services.rag_assistant import answer_query
from app.services.rf_3gpp_38901 import generate_site_rf_heatmap

router = APIRouter(tags=["Platform & Research"])
settings = get_settings()


@router.get("/health")
def health():
    return {"status": "ok", "service": settings.APP_NAME, "version": settings.APP_VERSION}


@router.get("/ready")
def ready(db: Session = Depends(get_db)):
    try:
        db.execute(select(Role.id).limit(1)).first()
        return {"status": "ready", "database": "connected", "mqtt_connected": mqtt_bridge.connected}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database not ready: {exc}")


@router.get("/metrics")
def metrics(db: Session = Depends(get_db)):
    # Lightweight Prometheus text format metrics endpoint
    users_n = len(db.execute(select(User.id)).scalars().all())
    projs_n = len(db.execute(select(Project.id)).scalars().all())
    devs_n = len(db.execute(select(Device.id)).scalars().all())
    ws_n = sum(ws_manager.active_counts.values())
    lines = [
        "# HELP ctai_users_total Total registered users",
        "# TYPE ctai_users_total gauge",
        f"ctai_users_total {users_n}",
        "# HELP ctai_projects_total Total projects",
        "# TYPE ctai_projects_total gauge",
        f"ctai_projects_total {projs_n}",
        "# HELP ctai_devices_total Total IoT devices",
        "# TYPE ctai_devices_total gauge",
        f"ctai_devices_total {devs_n}",
        "# HELP ctai_ws_connections Active WebSocket connections",
        "# TYPE ctai_ws_connections gauge",
        f"ctai_ws_connections {ws_n}",
    ]
    from fastapi.responses import PlainTextResponse
    return PlainTextResponse("\n".join(lines) + "\n")


@router.get("/roles")
def list_roles(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    roles = db.execute(select(Role)).scalars().all()
    return [{"id": r.id, "name": r.name, "display_name": r.display_name, "description": r.description} for r in roles]


@router.get("/alerts")
def list_global_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pids = user_accessible_project_ids(db, user)
    if not pids:
        return []
    alerts = db.execute(select(Alert).where(Alert.project_id.in_(pids)).order_by(desc(Alert.created_at)).limit(100)).scalars().all()
    projs = {p.id: p.code for p in db.execute(select(Project).where(Project.id.in_(pids))).scalars().all()}
    return [
        {
            "id": a.id, "project_id": a.project_id, "project_code": projs.get(a.project_id, ""),
            "category": a.category, "severity": a.severity, "title": a.title, "message": a.message,
            "status": a.status, "created_at": a.created_at.isoformat(),
        }
        for a in alerts
    ]


@router.get("/tasks")
def list_global_tasks(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pids = user_accessible_project_ids(db, user)
    if not pids:
        return []
    tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id.in_(pids)).order_by(ConstructionTask.wbs_code)).scalars().all()
    projs = {p.id: p.code for p in db.execute(select(Project).where(Project.id.in_(pids))).scalars().all()}
    return [
        {
            "id": t.id, "project_id": t.project_id, "project_code": projs.get(t.project_id, ""),
            "wbs_code": t.wbs_code, "title": t.title, "planned_pct": t.planned_pct,
            "actual_pct": t.actual_pct, "status": t.status, "weight": t.weight,
        }
        for t in tasks
    ]


@router.get("/ai/models")
def list_ai_models(db: Session = Depends(get_db)):
    models = db.execute(select(AIModel).order_by(AIModel.code)).scalars().all()
    out = []
    for m in models:
        vers = db.execute(select(ModelVersion).where(ModelVersion.model_id == m.id)).scalars().all()
        out.append({
            "id": m.id, "code": m.code, "name": m.name, "task": m.task,
            "architecture": m.architecture, "status": m.status, "license": m.license, "notes": m.notes,
            "versions": [
                {"tag": v.version_tag, "dataset_version": v.dataset_version, "metrics": v.metrics_json, "is_verified": v.is_verified}
                for v in vers
            ],
        })
    return out


@router.get("/ai/experiments")
def list_experiments(db: Session = Depends(get_db)):
    exps = db.execute(select(Experiment).order_by(desc(Experiment.created_at))).scalars().all()
    out = []
    for e in exps:
        res = db.execute(select(ExperimentResult).where(ExperimentResult.experiment_id == e.id)).scalars().all()
        out.append({
            "id": e.id, "code": e.code, "title": e.title, "module": e.module,
            "data_mode": e.data_mode, "status": e.status, "config": e.config_json,
            "results": [
                {"method_name": r.method_name, "network_profile": r.network_profile, "metrics": r.metrics_json, "seed": r.seed}
                for r in res
            ],
        })
    return out


@router.post("/ai/experiments/run-aim6")
def run_aim6_sweep():
    profiles = [
        ("5G_SA_NOMINAL", NetworkState(bandwidth_mbps=35.0, rtt_ms=18.0, packet_loss_pct=0.2, jitter_ms=3.0, event_severity="HIGH", asset_importance=0.9)),
        ("WIFI_6_SITE", NetworkState(bandwidth_mbps=18.0, rtt_ms=26.0, packet_loss_pct=0.5, jitter_ms=6.0, event_severity="HIGH", asset_importance=0.9)),
        ("4G_LTE_MODERATE", NetworkState(bandwidth_mbps=4.5, rtt_ms=58.0, packet_loss_pct=1.6, jitter_ms=14.0, event_severity="CRITICAL", asset_importance=0.95)),
        ("DEGRADED_LINK", NetworkState(bandwidth_mbps=1.1, rtt_ms=125.0, packet_loss_pct=4.2, jitter_ms=32.0, event_severity="CRITICAL", asset_importance=0.95)),
    ]
    return {
        "data_mode": "SIMULATED",
        "disclaimer": "Deterministic analytical simulation outputs comparing 6 strategies (incl. LYAPUNOV_SEMANTIC) across 4 network profiles.",
        "profiles": [{"profile": name, "results": compare_all_strategies(st)} for name, st in profiles],
    }


@router.post("/ai/experiments/run-aim6-v2")
def run_aim6_v2_benchmark(seed: int = 42, n_slots: int = 120):
    trace = simulate_link_trace(n_slots=min(max(n_slots, 30), 240), seed=seed)
    ablation = run_ablation_study(seeds=[42, 101, 2026, 777, 999], n_slots=min(max(n_slots, 30), 240))
    return {
        "data_mode": "SIMULATED",
        "trace": trace,
        "ablation": ablation,
        "imt2020": get_imt2020_comparison_matrix(),
    }


@router.get("/ai/imt2020")
def get_public_imt2020_matrix():
    return get_imt2020_comparison_matrix()


@router.get("/ai/experiments/significance")
def get_public_significance(n_seeds: int = 20, scenario: str = "CRANE_HANDOVER_5G_4G"):
    return run_statistical_significance_study(n_seeds=n_seeds, n_slots=120, scenario=scenario)


@router.get("/ai/slices-preview")
def get_public_slice_preview(total_uplink_mbps: float = 12.0, mmtc_sensors: int = 120):
    return allocate_5g_slices(total_uplink_mbps=total_uplink_mbps, mmtc_sensor_count=mmtc_sensors)


@router.get("/ai/rf-map")
def get_public_rf_map(band_key: str = "VNPT_N78_3750", elevation_m: float = 1.8):
    return generate_site_rf_heatmap(band_key=band_key, elevation_m=min(max(elevation_m, 1.5), 25.0))


@router.get("/ai/handover-walk")
def get_public_handover_walk(seed: int = 42):
    return simulate_5g_walk_handover(seed=seed, n_steps=80)


@router.get("/ai/energy-budget")
def get_public_energy_budget(sensor_interval_s: float = 5.0, delta_suppression_pct: float = 72.0):
    return compute_iot_energy_budget(
        sensor_interval_s=min(max(sensor_interval_s, 1.0), 60.0),
        delta_suppression_pct=min(max(delta_suppression_pct, 0.0), 92.0),
    )


@router.get("/ai/mec-pareto")
def get_public_mec_pareto(n_cameras: int = 4, fps: float = 5.0, rtt_ms: float = 18.0):
    return compute_mec_pareto_frontier(
        n_cameras=min(max(n_cameras, 1), 16),
        fps=min(max(fps, 1.0), 30.0),
        rtt_ms=min(max(rtt_ms, 5.0), 250.0),
    )


@router.post("/assistant/query")
def assistant_query(payload: AssistantQueryRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    accessible = user_accessible_project_ids(db, user)
    if payload.project_id and payload.project_id not in accessible:
        raise HTTPException(status_code=403, detail="Unauthorized project scope for assistant query.")
    return answer_query(db, payload.query, accessible, payload.project_id, payload.locale)


# ---------------- Admin Endpoints (strict RBAC) ----------------

@router.get("/admin/users")
def admin_list_users(ctx=Depends(require_global_permission("admin:read")), db: Session = Depends(get_db)):
    users = db.execute(select(User).order_by(desc(User.created_at))).scalars().all()
    return [
        {
            "id": u.id, "email": u.email, "full_name": u.full_name,
            "is_active": u.is_active, "is_super_admin": u.is_super_admin,
            "mfa_enabled": u.mfa_enabled, "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.get("/admin/organizations")
def admin_list_orgs(ctx=Depends(require_global_permission("admin:read")), db: Session = Depends(get_db)):
    orgs = db.execute(select(Organization)).scalars().all()
    return [{"id": o.id, "name": o.name, "slug": o.slug, "country": o.country, "created_at": o.created_at.isoformat()} for o in orgs]


@router.get("/admin/audit-logs")
def admin_audit_logs(limit: int = 100, ctx=Depends(require_global_permission("audit:read")), db: Session = Depends(get_db)):
    logs = db.execute(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(min(limit, 500))).scalars().all()
    return [
        {
            "id": l.id, "action": l.action, "resource_type": l.resource_type, "resource_id": l.resource_id,
            "user_id": l.user_id, "project_id": l.project_id, "ip_address": l.ip_address,
            "outcome": l.outcome, "details": l.details, "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/admin/system-health")
def admin_system_health(ctx=Depends(require_global_permission("admin:read")), db: Session = Depends(get_db)):
    return {
        "api": "healthy",
        "version": settings.APP_VERSION,
        "database_dialect": db.bind.dialect.name if db.bind else "unknown",
        "mqtt_enabled": settings.MQTT_ENABLED,
        "mqtt_connected": mqtt_bridge.connected,
        "ai_detector_backend": get_cv_runtime_status()["active_tier"],
        "face_recognition_enabled": settings.AI_ENABLE_FACE_RECOGNITION,
        "active_ws_connections": ws_manager.active_counts,
        "counts": {
            "users": len(db.execute(select(User.id)).scalars().all()),
            "organizations": len(db.execute(select(Organization.id)).scalars().all()),
            "projects": len(db.execute(select(Project.id)).scalars().all()),
            "devices": len(db.execute(select(Device.id)).scalars().all()),
        },
    }


# ---------------- Authenticated Project-Scoped WebSocket ----------------

@router.websocket("/ws/projects/{project_id}")
async def project_ws(websocket: WebSocket, project_id: str, token: str = Query(default="")):
    if not token:
        await websocket.close(code=4401)
        return
    try:
        payload = decode_token(token, expected_type="access")
        user_id = payload.get("sub")
    except jwt.PyJWTError:
        await websocket.close(code=4401)
        return

    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if not user or not user.is_active:
            await websocket.close(code=4401)
            return
        try:
            roles = get_user_project_roles(db, user, project_id)
        except HTTPException:
            await websocket.close(code=4404)
            return
        if not roles:
            await websocket.close(code=4403)
            return
    finally:
        db.close()

    await ws_manager.connect(project_id, websocket)
    try:
        await websocket.send_json({"type": "CONNECTED", "project_id": project_id})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        await ws_manager.disconnect(project_id, websocket)
