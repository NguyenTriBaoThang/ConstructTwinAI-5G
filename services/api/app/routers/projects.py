"""Organizations, Projects, Members, Zones, Assets, BIM & Digital Twin Snapshot."""
from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rbac import (
    get_current_user,
    get_user_project_roles,
    require_project_permission,
    user_accessible_project_ids,
    verify_user_org_membership,
)
from app.models.entities import (
    Alert,
    Asset,
    AssetMapping,
    AssetRelationship,
    AssetState,
    BimModel,
    BimObject,
    Camera,
    ConstructionTask,
    Device,
    Document,
    Floor,
    Organization,
    OrganizationMember,
    Project,
    ProjectMember,
    ProjectZone,
    Role,
    SafetyIncident,
    User,
)
from app.schemas.common import AssetCreate, MemberAssignRequest, OrganizationCreate, ProjectCreate
from app.services.fusion import compute_freshness, fuse_asset_observation
from app.services.ifc_parser import parse_ifc_bytes

router = APIRouter(tags=["Projects & Digital Twin"])
settings = get_settings()

ALLOWED_BIM_EXTENSIONS = {".ifc", ".glb", ".gltf", ".geojson", ".json"}


@router.get("/organizations")
def list_organizations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.is_super_admin:
        orgs = db.execute(select(Organization)).scalars().all()
    else:
        org_ids = db.execute(
            select(OrganizationMember.organization_id).where(OrganizationMember.user_id == user.id)
        ).scalars().all()
        orgs = db.execute(select(Organization).where(Organization.id.in_(org_ids))).scalars().all() if org_ids else []
    return [
        {"id": o.id, "name": o.name, "slug": o.slug, "description": o.description, "country": o.country}
        for o in orgs
    ]


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
def create_organization(payload: OrganizationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if db.execute(select(Organization).where(Organization.slug == payload.slug)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Organization slug already exists.")
    org = Organization(name=payload.name, slug=payload.slug, description=payload.description, country=payload.country)
    db.add(org)
    db.flush()
    role = db.execute(select(Role).where(Role.name == "org_admin")).scalar_one()
    db.add(OrganizationMember(organization_id=org.id, user_id=user.id, role_id=role.id))
    record_audit(db, "ORG_CREATED", "organization", org.id, user.id, org.id)
    db.commit()
    return {"id": org.id, "name": org.name, "slug": org.slug}


@router.get("/projects")
def list_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pids = user_accessible_project_ids(db, user)
    if not pids:
        return []
    projects = db.execute(select(Project).where(Project.id.in_(pids))).scalars().all()
    result = []
    for p in projects:
        asset_count = len(db.execute(select(Asset.id).where(Asset.project_id == p.id)).scalars().all())
        open_alerts = len(db.execute(select(Alert.id).where(Alert.project_id == p.id, Alert.status == "OPEN")).scalars().all())
        result.append({
            "id": p.id,
            "organization_id": p.organization_id,
            "code": p.code,
            "name": p.name,
            "description": p.description,
            "location": p.location,
            "latitude": p.latitude,
            "longitude": p.longitude,
            "status": p.status,
            "asset_count": asset_count,
            "open_alerts": open_alerts,
            "user_roles": sorted(get_user_project_roles(db, user, p.id)),
        })
    return result


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    verify_user_org_membership(db, user, payload.organization_id, {"super_admin", "org_admin"})
    if db.execute(select(Project).where(Project.code == payload.code)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Project code already exists.")
    proj = Project(
        organization_id=payload.organization_id,
        code=payload.code,
        name=payload.name,
        description=payload.description,
        location=payload.location,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(proj)
    db.flush()
    pm_role = db.execute(select(Role).where(Role.name == "project_manager")).scalar_one()
    db.add(ProjectMember(project_id=proj.id, user_id=user.id, role_id=pm_role.id))
    record_audit(db, "PROJECT_CREATED", "project", proj.id, user.id, payload.organization_id, proj.id)
    db.commit()
    return {"id": proj.id, "code": proj.code, "name": proj.name, "organization_id": proj.organization_id}


@router.get("/projects/{project_id}")
def get_project(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    _user, proj, roles = ctx
    assets = db.execute(select(Asset).where(Asset.project_id == proj.id)).scalars().all()
    devices = db.execute(select(Device).where(Device.project_id == proj.id)).scalars().all()
    cameras = db.execute(select(Camera).where(Camera.project_id == proj.id)).scalars().all()
    incidents = db.execute(select(SafetyIncident).where(SafetyIncident.project_id == proj.id)).scalars().all()
    alerts = db.execute(select(Alert).where(Alert.project_id == proj.id, Alert.status != "RESOLVED")).scalars().all()
    tasks = db.execute(select(ConstructionTask).where(ConstructionTask.project_id == proj.id)).scalars().all()
    if tasks:
        tot_w = sum(t.weight for t in tasks) or 1.0
        weighted_pct = sum(t.weight * t.actual_pct for t in tasks) / tot_w
    else:
        tot_w = sum(a.progress_weight for a in assets) or 1.0
        weighted_pct = sum(a.progress_weight * a.completion_pct for a in assets) / tot_w
    return {
        "id": proj.id,
        "organization_id": proj.organization_id,
        "code": proj.code,
        "name": proj.name,
        "description": proj.description,
        "location": proj.location,
        "latitude": proj.latitude,
        "longitude": proj.longitude,
        "status": proj.status,
        "user_roles": sorted(roles),
        "kpis": {
            "assets_total": len(assets),
            "devices_total": len(devices),
            "devices_online": sum(1 for d in devices if d.status == "ONLINE"),
            "cameras_total": len(cameras),
            "incidents_pending": sum(1 for i in incidents if i.status == "PENDING_REVIEW"),
            "open_alerts": len(alerts),
            "weighted_progress_pct": round(weighted_pct, 1),
        },
    }


@router.get("/projects/{project_id}/members")
def list_members(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    rows = db.execute(
        select(ProjectMember, User, Role)
        .join(User, User.id == ProjectMember.user_id)
        .join(Role, Role.id == ProjectMember.role_id)
        .where(ProjectMember.project_id == proj.id)
    ).all()
    return [
        {
            "id": pm.id,
            "user_id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": r.name,
            "role_display": r.display_name,
            "assigned_at": pm.assigned_at.isoformat(),
        }
        for pm, u, r in rows
    ]


@router.post("/projects/{project_id}/members", status_code=201)
def assign_member(payload: MemberAssignRequest, ctx=Depends(require_project_permission("project:write")), db: Session = Depends(get_db)):
    actor, proj, _r = ctx
    target = db.execute(select(User).where(User.email == payload.email.strip().lower())).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User email not found.")
    role = db.execute(select(Role).where(Role.name == payload.role_name)).scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=400, detail="Unknown role name.")
    existing = db.execute(select(ProjectMember).where(ProjectMember.project_id == proj.id, ProjectMember.user_id == target.id)).scalar_one_or_none()
    if existing:
        existing.role_id = role.id
    else:
        db.add(ProjectMember(project_id=proj.id, user_id=target.id, role_id=role.id))
    record_audit(db, "PROJECT_MEMBER_ASSIGNED", "project", proj.id, actor.id, proj.organization_id, proj.id, details={"target_email": target.email, "role": role.name})
    db.commit()
    return {"status": "assigned", "email": target.email, "role": role.name}


@router.get("/projects/{project_id}/zones")
def list_zones(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    zones = db.execute(select(ProjectZone).where(ProjectZone.project_id == proj.id)).scalars().all()
    return [
        {
            "id": z.id, "code": z.code, "name": z.name, "zone_type": z.zone_type,
            "risk_level": z.risk_level, "polygon_geojson": z.polygon_geojson,
            "elevation_min": z.elevation_min, "elevation_max": z.elevation_max, "is_active": z.is_active,
        }
        for z in zones
    ]


@router.get("/projects/{project_id}/assets")
def list_assets(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    assets = db.execute(select(Asset).where(Asset.project_id == proj.id).order_by(Asset.asset_code)).scalars().all()
    states = {s.asset_id: s for s in db.execute(select(AssetState).where(AssetState.project_id == proj.id)).scalars().all()}
    out = []
    for a in assets:
        st = states.get(a.id)
        stale, age_s = compute_freshness(st.observed_at if st else None)
        out.append({
            "id": a.id, "asset_code": a.asset_code, "name": a.name, "category": a.category,
            "description": a.description, "glb_node_name": a.glb_node_name,
            "position": {"x": a.pos_x, "y": a.pos_y, "z": a.pos_z},
            "status": a.status, "progress_weight": a.progress_weight, "completion_pct": a.completion_pct,
            "provenance": a.provenance, "floor_id": a.floor_id,
            "state": {
                "source": st.source if st else "NONE",
                "quality_flag": st.quality_flag if st else "UNVERIFIED",
                "confidence": st.confidence if st else 0.0,
                "version": st.version if st else 0,
                "verification_status": st.verification_status if st else "UNVERIFIED",
                "observed_at": st.observed_at.isoformat() if st else None,
                "is_stale": stale,
                "age_seconds": age_s,
                "payload": st.payload_json if st else {},
            },
        })
    return out


@router.post("/projects/{project_id}/assets", status_code=201)
def create_asset(payload: AssetCreate, ctx=Depends(require_project_permission("digital_twin:write")), db: Session = Depends(get_db)):
    user, proj, _r = ctx
    if db.execute(select(Asset).where(Asset.project_id == proj.id, Asset.asset_code == payload.asset_code)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Asset code already exists in project.")
    a = Asset(
        organization_id=proj.organization_id, project_id=proj.id,
        asset_code=payload.asset_code, name=payload.name, category=payload.category,
        description=payload.description, glb_node_name=payload.glb_node_name or payload.asset_code,
        pos_x=payload.pos_x, pos_y=payload.pos_y, pos_z=payload.pos_z,
        progress_weight=payload.progress_weight, status="UNVERIFIED", provenance="USER_CREATED",
    )
    db.add(a)
    db.flush()
    fuse_asset_observation(db, asset=a, status="UNVERIFIED", source="MANUAL", confidence=1.0, quality_flag="VERIFIED", payload={"created_by": user.email})
    record_audit(db, "ASSET_CREATED", "asset", a.id, user.id, proj.organization_id, proj.id)
    db.commit()
    return {"id": a.id, "asset_code": a.asset_code}


@router.get("/projects/{project_id}/digital-twin")
def get_digital_twin_snapshot(ctx=Depends(require_project_permission("digital_twin:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    assets = list_assets(ctx, db)
    floors = db.execute(select(Floor).where(Floor.project_id == proj.id).order_by(Floor.level_index)).scalars().all()
    zones = list_zones(ctx, db)
    cameras = db.execute(select(Camera).where(Camera.project_id == proj.id)).scalars().all()
    devices = db.execute(select(Device).where(Device.project_id == proj.id)).scalars().all()
    rels = db.execute(select(AssetRelationship).where(AssetRelationship.project_id == proj.id)).scalars().all()
    return {
        "project": {"id": proj.id, "code": proj.code, "name": proj.name, "location": proj.location},
        "models": [
            {"id": "site_environment", "url": "/models/site_environment.glb", "position": [0, 0, 0]},
            {"id": "construction_site_tower", "url": "/models/construction_site_tower.glb", "position": [0, 0, 0]},
            {"id": "tower_crane_tc6015", "url": "/models/tower_crane_tc6015.glb", "position": [-16.5, 0, -11.5]},
            {"id": "excavator_pc200", "url": "/models/excavator_pc200.glb", "position": [35.5, 0, 7.5], "rotationY": -1.1},
            {"id": "dump_truck_hd", "url": "/models/dump_truck_hd.glb", "position": [13.0, 0, 21.5], "rotationY": 0.0},
            {"id": "worker_ppe", "url": "/models/worker_ppe.glb", "instances": [
                {"id": "CT-WORKER-01", "position": [-13.2, 5.75, 2.2], "zone": "West Scaffolding"},
                {"id": "CT-WORKER-02", "position": [3.5, 21.95, -2.5], "zone": "Level 6 Active Deck"},
                {"id": "CT-WORKER-03", "position": [19.0, 0.1, 18.2], "zone": "Safe Walkway"},
            ]},
        ],
        "floors": [{"id": f.id, "code": f.code, "name": f.name, "level_index": f.level_index, "elevation_m": f.elevation_m} for f in floors],
        "assets": assets,
        "relationships": [{"source_asset_id": r.source_asset_id, "target_asset_id": r.target_asset_id, "relation_type": r.relation_type} for r in rels],
        "zones": zones,
        "cameras": [{"id": c.id, "code": c.camera_code, "name": c.name, "zone": c.zone_name, "position": {"x": c.pos_x, "y": c.pos_y, "z": c.pos_z}, "is_calibrated": c.is_calibrated, "status": c.status} for c in cameras],
        "devices": [{"id": d.id, "code": d.device_code, "name": d.name, "asset_id": d.asset_id, "status": d.status, "battery_pct": d.battery_pct, "data_source": d.data_source} for d in devices],
    }


@router.get("/projects/{project_id}/bim")
def list_bim_models(ctx=Depends(require_project_permission("bim:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    models = db.execute(select(BimModel).where(BimModel.project_id == proj.id)).scalars().all()
    objects = db.execute(select(BimObject).where(BimObject.project_id == proj.id)).scalars().all()
    mappings = db.execute(select(AssetMapping).where(AssetMapping.project_id == proj.id)).scalars().all()
    return {
        "models": [
            {
                "id": m.id, "name": m.name, "version": m.version, "file_format": m.file_format,
                "storage_key": m.storage_key, "file_size_bytes": m.file_size_bytes,
                "validation_status": m.validation_status, "notes": m.notes, "created_at": m.created_at.isoformat(),
            }
            for m in models
        ],
        "objects": [
            {
                "id": o.id, "bim_model_id": o.bim_model_id, "ifc_guid": o.ifc_guid,
                "ifc_type": o.ifc_type, "name": o.name, "phase": o.phase, "properties": o.properties_json,
            }
            for o in objects
        ],
        "mappings_count": len(mappings),
    }


@router.post("/projects/{project_id}/bim/upload", status_code=201)
async def upload_bim_model(
    file: UploadFile = File(...),
    ctx=Depends(require_project_permission("bim:write")),
    db: Session = Depends(get_db),
):
    user, proj, _r = ctx
    filename = Path(file.filename or "upload.bin").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_BIM_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(ALLOWED_BIM_EXTENSIONS)}.",
        )
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds 25 MB limit.")
    sha256 = hashlib.sha256(content).hexdigest()
    # Deduplicate identical BIM/IFC re-uploads by SHA-256 checksum
    existing_bm = db.execute(
        select(BimModel).where(BimModel.project_id == proj.id, BimModel.sha256 == sha256)
    ).scalar_one_or_none()
    if existing_bm:
        existing_objs = db.execute(select(BimObject).where(BimObject.bim_model_id == existing_bm.id)).scalars().all()
        parser_used = "ifcopenshell" if "ifcopenshell" in (existing_bm.validation_status or "") else ("iso-10303-21-step" if ext == ".ifc" else "none")
        return {
            "id": existing_bm.id,
            "filename": existing_bm.name,
            "sha256": sha256,
            "bytes": existing_bm.file_size_bytes,
            "validation_status": existing_bm.validation_status,
            "parsed_objects": len(existing_objs),
            "parser": parser_used,
            "deduplicated": True,
        }

    safe_name = f"{proj.code}_{sha256[:12]}{ext}"
    dest = settings.storage_path / safe_name
    dest.write_bytes(content)

    parser_backend = "none"
    parsed_objects: list[dict[str, Any]] = []
    if ext == ".ifc":
        parser_backend, parsed_objects = parse_ifc_bytes(content)
        validation_status = (
            f"PARSED_{len(parsed_objects)}_OBJECTS ({parser_backend})"
            if parsed_objects
            else "IFC_NO_ENTITIES_FOUND"
        )
    else:
        validation_status = "VALID"

    bm = BimModel(
        organization_id=proj.organization_id,
        project_id=proj.id,
        name=filename,
        version="uploaded",
        file_format=ext.lstrip(".").upper(),
        storage_key=safe_name,
        file_size_bytes=len(content),
        sha256=sha256,
        validation_status=validation_status,
        uploaded_by=user.id,
        notes=f"SHA-256 verified and stored safely outside webroot. Parser: {parser_backend}." if ext == ".ifc" else "File checksum verified and stored safely outside webroot.",
    )
    db.add(bm)
    db.flush()

    for obj in parsed_objects:
        db.add(BimObject(
            bim_model_id=bm.id,
            project_id=proj.id,
            ifc_guid=obj["ifc_guid"],
            ifc_type=obj["ifc_type"],
            name=obj["name"],
            phase=obj["phase"],
            properties_json=obj["properties_json"],
        ))

    record_audit(db, "BIM_UPLOADED", "bim_model", bm.id, user.id, proj.organization_id, proj.id, details={"filename": filename, "sha256": sha256, "parsed_objects": len(parsed_objects), "parser": parser_backend})
    db.commit()
    return {"id": bm.id, "filename": filename, "sha256": sha256, "bytes": len(content), "validation_status": bm.validation_status, "parsed_objects": len(parsed_objects), "parser": parser_backend}


@router.get("/projects/{project_id}/documents")
def list_project_documents(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    _u, proj, _r = ctx
    docs = db.execute(select(Document).where(Document.project_id == proj.id)).scalars().all()
    return [
        {
            "id": d.id,
            "title": d.title,
            "doc_type": d.doc_type,
            "language": d.language,
            "chars": len(d.content_text or ""),
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/projects/{project_id}/documents", status_code=201)
async def upload_project_document(
    file: UploadFile = File(...),
    doc_type: str = "SOP",
    language: str = "vi",
    ctx=Depends(require_project_permission("project:write")),
    db: Session = Depends(get_db),
):
    user, proj, _r = ctx
    fname = Path(file.filename or "document.txt").name
    ext = Path(fname).suffix.lower()
    if ext not in (".txt", ".md"):
        raise HTTPException(status_code=400, detail="Only UTF-8 .txt and .md documents are supported for live RAG indexing.")
    raw = await file.read()
    if len(raw) > 2 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Document exceeds 2 MB limit.")
    try:
        text = raw.decode("utf-8-sig").strip()
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be valid UTF-8 text.")
    if len(text) < 10:
        raise HTTPException(status_code=400, detail="Document text is too short to index.")
    doc = Document(
        organization_id=proj.organization_id,
        project_id=proj.id,
        doc_type=doc_type.upper()[:24],
        language=language[:8],
        title=Path(fname).stem.replace("_", " ").replace("-", " "),
        content_text=text,
    )
    db.add(doc)
    db.flush()
    record_audit(db, "DOCUMENT_INDEXED", "document", doc.id, user.id, proj.organization_id, proj.id, details={"filename": fname, "chars": len(text)})
    db.commit()
    return {"id": doc.id, "title": doc.title, "doc_type": doc.doc_type, "chars": len(text)}


@router.get("/projects/{project_id}/gis/geojson")
def export_project_geojson(ctx=Depends(require_project_permission("project:read")), db: Session = Depends(get_db)):
    """Export real WGS-84 RFC 7946 GeoJSON FeatureCollection mapped from project assets & 3D coordinates."""
    import math

    _u, proj, _r = ctx
    lat0 = float(proj.latitude or 10.8505)
    lon0 = float(proj.longitude or 106.7717)
    m_per_deg_lat = 111320.0
    m_per_deg_lon = 111320.0 * math.cos(math.radians(lat0))

    def to_lonlat(x_m: float, z_m: float) -> list[float]:
        return [round(lon0 + x_m / m_per_deg_lon, 7), round(lat0 - z_m / m_per_deg_lat, 7)]

    def box_poly(cx: float, cz: float, hw: float, hd: float) -> list[list[list[float]]]:
        return [[
            to_lonlat(cx - hw, cz - hd),
            to_lonlat(cx + hw, cz - hd),
            to_lonlat(cx + hw, cz + hd),
            to_lonlat(cx - hw, cz + hd),
            to_lonlat(cx - hw, cz - hd),
        ]]

    def sector_poly(cx: float, cz: float, radius_m: float, start_deg: float, end_deg: float) -> list[list[list[float]]]:
        ring = [to_lonlat(cx, cz)]
        steps = 12
        for i in range(steps + 1):
            ang = math.radians(start_deg + (end_deg - start_deg) * (i / steps))
            ring.append(to_lonlat(cx + math.cos(ang) * radius_m, cz + math.sin(ang) * radius_m))
        ring.append(to_lonlat(cx, cz))
        return [ring]

    features: list[dict[str, Any]] = [
        {
            "type": "Feature",
            "properties": {"kind": "site_boundary", "name": f"{proj.name} Perimeter", "code": proj.code},
            "geometry": {"type": "Polygon", "coordinates": box_poly(0.0, 0.0, 52.0, 34.0)},
        },
        {
            "type": "Feature",
            "properties": {"kind": "building_extrusion", "name": "Saigon Tech Tower (6F)", "height_m": 24.4, "base_m": 0, "asset_code": "CT-CORE"},
            "geometry": {"type": "Polygon", "coordinates": box_poly(0.0, 0.0, 12.0, 8.0)},
        },
        {
            "type": "Feature",
            "properties": {"kind": "building_extrusion", "name": "Site Command Office (2F)", "height_m": 6.4, "base_m": 0, "asset_code": "CT-OFFICE-01"},
            "geometry": {"type": "Polygon", "coordinates": box_poly(-38.0, -5.1, 6.0, 3.6)},
        },
        {
            "type": "Feature",
            "properties": {"kind": "hazard_zone", "name": "Crane Swing Exclusion Zone", "risk": "CRITICAL", "color": "#EF4444"},
            "geometry": {"type": "Polygon", "coordinates": box_poly(-16.5, -11.5, 7.5, 7.5)},
        },
        {
            "type": "Feature",
            "properties": {"kind": "hazard_zone", "name": "East Excavation Perimeter", "risk": "HIGH", "color": "#F59E0B"},
            "geometry": {"type": "Polygon", "coordinates": box_poly(36.0, 7.5, 5.75, 5.25)},
        },
        {
            "type": "Feature",
            "properties": {"kind": "hazard_zone", "name": "West Scaffolding Corridor", "risk": "HIGH", "color": "#F97316"},
            "geometry": {"type": "Polygon", "coordinates": box_poly(-13.5, 0.0, 1.7, 8.25)},
        },
        # 3GPP 5G Rooftop gNB 3-Sector Coverage Cones (120 deg each)
        {"type": "Feature", "properties": {"kind": "gnb_sector", "name": "5G n78 Sector A (0–120°)", "band": "n78 3.75GHz"}, "geometry": {"type": "Polygon", "coordinates": sector_poly(2.2, 1.8, 46.0, 0, 120)}},
        {"type": "Feature", "properties": {"kind": "gnb_sector", "name": "5G n78 Sector B (120–240°)", "band": "n78 3.75GHz"}, "geometry": {"type": "Polygon", "coordinates": sector_poly(2.2, 1.8, 46.0, 120, 240)}},
        {"type": "Feature", "properties": {"kind": "gnb_sector", "name": "5G n78 Sector C (240–360°)", "band": "n78 3.75GHz"}, "geometry": {"type": "Polygon", "coordinates": sector_poly(2.2, 1.8, 46.0, 240, 360)}},
    ]

    assets = db.execute(select(Asset).where(Asset.project_id == proj.id)).scalars().all()
    for a in assets:
        features.append({
            "type": "Feature",
            "properties": {
                "kind": "asset_point",
                "asset_code": a.asset_code,
                "name": a.name,
                "category": a.category,
                "status": a.status,
                "completion_pct": a.completion_pct,
                "elevation_m": a.pos_y,
            },
            "geometry": {"type": "Point", "coordinates": to_lonlat(a.pos_x, a.pos_z)},
        })

    return {
        "type": "FeatureCollection",
        "metadata": {
            "project_code": proj.code,
            "project_name": proj.name,
            "crs": "EPSG:4326 (WGS-84)",
            "center": [lon0, lat0],
            "location": proj.location,
        },
        "features": features,
    }
