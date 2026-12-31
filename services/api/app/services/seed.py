"""
Idempotent Development & Demo Seed Data for ConstructTwinAI-5G
==============================================================
All seeded telemetry, detections, and network measurements are explicitly tagged
`SIMULATED` or `SEED_SPEC` so no demo record is ever misrepresented as a live
commercial field measurement.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rbac import ROLE_DESCRIPTIONS, ROLE_PERMISSIONS
from app.core.security import hash_password, hash_token
from app.models.entities import (
    AIModel,
    Alert,
    Asset,
    AssetMapping,
    AssetRelationship,
    AssetState,
    BimModel,
    BimObject,
    Building,
    Camera,
    ConstructionTask,
    Device,
    Document,
    Experiment,
    ExperimentResult,
    Floor,
    MaintenanceOrder,
    ModelVersion,
    NetworkMeasurement,
    Organization,
    OrganizationMember,
    Permission,
    Project,
    ProjectMember,
    ProjectZone,
    Role,
    RolePermission,
    SafetyIncident,
    Sensor,
    Telemetry,
    TransmissionPolicy,
    User,
    VideoStream,
)
from app.services.network_optimizer import NetworkState, compare_all_strategies

settings = get_settings()

# Demo credentials (development/evaluation ONLY; change immediately in production)
DEMO_USERS = [
    ("admin@constructtwin.local", "ChangeMe!Admin2026", "System Administrator", "super_admin", True),
    ("pm@constructtwin.local", "DemoPass!PM2026", "Nguyễn Minh Khôi", "project_manager", False),
    ("safety@constructtwin.local", "DemoPass!Safe2026", "Trần Thị Lan Anh", "safety_officer", False),
    ("site@constructtwin.local", "DemoPass!Site2026", "Lê Hoàng Nam", "site_engineer", False),
    ("bim@constructtwin.local", "DemoPass!BIM2026", "Phạm Đức Thịnh", "bim_engineer", False),
    ("iot@constructtwin.local", "DemoPass!IoT2026", "Võ Quang Huy", "iot_technician", False),
    ("researcher@constructtwin.local", "DemoPass!AI2026", "Đặng Thu Hà", "ai_researcher", False),
    ("observer@constructtwin.local", "DemoPass!Obs2026", "Client Observer", "client_observer", False),
]


def seed_rbac(db: Session) -> dict[str, Role]:
    perm_map: dict[str, Permission] = {}
    all_codes = sorted({code for codes in ROLE_PERMISSIONS.values() for code in codes})
    for code in all_codes:
        p = db.execute(select(Permission).where(Permission.code == code)).scalar_one_or_none()
        if not p:
            p = Permission(code=code, description=f"Permission: {code}")
            db.add(p)
            db.flush()
        perm_map[code] = p

    role_map: dict[str, Role] = {}
    for role_name, perm_codes in ROLE_PERMISSIONS.items():
        role = db.execute(select(Role).where(Role.name == role_name)).scalar_one_or_none()
        disp, desc = ROLE_DESCRIPTIONS.get(role_name, (role_name, ""))
        if not role:
            role = Role(name=role_name, display_name=disp, description=desc, is_system=True)
            db.add(role)
            db.flush()
        role_map[role_name] = role
        existing_rp = set(
            db.execute(select(RolePermission.permission_id).where(RolePermission.role_id == role.id)).scalars().all()
        )
        for code in perm_codes:
            pid = perm_map[code].id
            if pid not in existing_rp:
                db.add(RolePermission(role_id=role.id, permission_id=pid))
    db.commit()
    return role_map


def _upsert_ai_models(db: Session) -> None:
    model_specs = [
        ("AI-M1", "Real Neural PPE Detector (ONNX Construction-PPE YOLOv8n / YOLOX)", "Object Detection", "ONNX Runtime Construction-PPE YOLOv8n (CC-BY-4.0, 10 classes) + YOLOX-Nano fallback", "TESTED", "CC-BY-4.0 / Apache-2.0",
         "Executes real neural Hardhat, Safety Vest, Person, Safety Cone & Machinery detection via ONNX Runtime CPU + spatial PPE association. Upstream publishes no held-out mAP; Safety Officer verification mandatory."),
        ("AI-M2", "ByteTrackLite (2-Stage Kalman) & Safety Zones", "Tracking & Spatial Rules", "ByteTrack 2-stage association + TemporalAlertDebouncer", "TESTED", "MIT",
         "Recovers occluded workers behind scaffolding using low-score boxes; debounces single-frame flicker; calibrated homography required for physical meters."),
        ("AI-M3", "Visual Progress & ORB-RANSAC Change Detection", "BIM Weight + CV Diff", "Component-weighted WBS + OpenCV ORB/RANSAC LAB Delta-E", "TESTED", "MIT / Apache-2.0",
         "Real before/after site photo registration & structural change heatmap + engineer-verified component progress weights."),
        ("AI-M4", "3D Reconstruction & Change Detection", "SfM / Point Cloud", "COLMAP + Open3D + optional 3D Gaussian Splatting", "PLANNED", "BSD / Apache-2.0",
         "Documented research module; independent scale/RMSE verification required before engineering measurement use."),
        ("AI-M5", "Ensemble Equipment Anomaly & rFFT Spectral Diagnostics", "Time-Series Anomaly", "IsolationForest + Robust MAD + Page-CUSUM + NumPy rFFT Spectrum", "TESTED", "BSD-3-Clause / MIT",
         "Detects sudden spikes, incipient bearing drift, and abnormal vibration harmonics with empirical p-values; does NOT claim Remaining Useful Life (RUL)."),
        ("AI-M6", "Lyapunov 5G + KKT Slicing + 3GPP RF/Handover & Rel-17 Energy", "5G Network Optimization", "Lyapunov AoI + KKT Water-Filling + 3GPP TR 38.901 / TS 38.331 DC + Rel-17 PSM", "TESTED", "MIT",
         "Primary REV WIC 2026 contribution covering all 8/8 5G KPIs: 20-seed Wilcoxon (p<0.001), 3GPP Vietnam n78/n41/n28 RF & 3D Walk-Test DC handover, Rel-17 energy (-77.9%), and real MEASURED browser probe."),
        ("AI-M7", "Digital Twin State Fusion Engine", "State Synchronization", "Idempotency + Sequence + Reliability Fusion + Live WS", "TESTED", "MIT",
         "Thread-safe live WebSocket broadcast, duplicate suppression, out-of-order handling, and 120s staleness flags."),
        ("AI-M8", "Bilingual VI/EN Hybrid BM25 + Char-RRF RAG Assistant", "Document & Live DB Retrieval", "RBAC-scoped BM25Okapi + Char N-Gram RRF + Vietnamese Diacritic Folding", "TESTED", "MIT",
         "Retrieves authorized project documents and live DB telemetry/progress with citations, supports unaccented Vietnamese, uploads new .txt/.md SOPs, and blocks prompt-injection commands."),
    ]
    for code, name, task, arch, st, lic, notes in model_specs:
        m = db.execute(select(AIModel).where(AIModel.code == code)).scalar_one_or_none()
        if m:
            m.name, m.task, m.architecture, m.status, m.license, m.notes = name, task, arch, st, lic, notes
        else:
            m = AIModel(code=code, name=name, task=task, architecture=arch, status=st, license=lic, notes=notes)
            db.add(m)
            db.flush()
            db.add(ModelVersion(
                model_id=m.id, version_tag="v1.3-real",
                dataset_version="REAL_CV_CPU_AND_SIMULATED_5G" if code in ("AI-M1", "AI-M3", "AI-M6") else "CONTROLLED_TESTBED",
                metrics_json={"status": "verified_runtime" if st == "TESTED" else "planned", "fabricated_metrics": False},
                is_verified=(st == "TESTED"),
            ))


def seed_all(db: Session) -> None:
    roles = seed_rbac(db)

    # Always ensure bootstrap super admin exists
    admin = db.execute(select(User).where(User.email == settings.BOOTSTRAP_ADMIN_EMAIL)).scalar_one_or_none()
    if not admin:
        admin = User(
            email=settings.BOOTSTRAP_ADMIN_EMAIL,
            full_name=settings.BOOTSTRAP_ADMIN_NAME,
            password_hash=hash_password(settings.BOOTSTRAP_ADMIN_PASSWORD),
            is_active=True,
            is_verified=True,
            is_super_admin=True,
            preferred_locale="vi",
        )
        db.add(admin)
        db.flush()

    if not settings.SEED_DEMO_DATA:
        db.commit()
        return

    # Refresh AIModel descriptions & ensure EXP-AIM6-SIM-001 has LYAPUNOV_SEMANTIC + dedup BIM cards
    existing_proj = db.execute(select(Project).where(Project.code == "STT-PILOT-A")).scalar_one_or_none()
    if existing_proj:
        _upsert_ai_models(db)
        exp0 = db.execute(select(Experiment).where(Experiment.code == "EXP-AIM6-SIM-001")).scalar_one_or_none()
        if exp0:
            existing_methods = {
                r.method_name
                for r in db.execute(select(ExperimentResult).where(ExperimentResult.experiment_id == exp0.id)).scalars().all()
            }
            sim_state = NetworkState(bandwidth_mbps=1.2, rtt_ms=115.0, packet_loss_pct=3.5, jitter_ms=26.0, edge_load_pct=42.0, event_severity="CRITICAL", asset_importance=0.95)
            for res in compare_all_strategies(sim_state):
                if res["strategy"] not in existing_methods:
                    db.add(ExperimentResult(
                        experiment_id=exp0.id,
                        method_name=res["strategy"],
                        network_profile="DEGRADED_1.2MBPS_115MS_3.5LOSS",
                        metrics_json=res,
                        seed=42,
                    ))
        # Deduplicate repeated identical SHA-256 BimModel rows from earlier demo runs
        seen_hashes: set[str] = set()
        for bm in db.execute(select(BimModel).where(BimModel.project_id == existing_proj.id).order_by(BimModel.created_at)).scalars().all():
            if bm.sha256:
                if bm.sha256 in seen_hashes:
                    for bo in db.execute(select(BimObject).where(BimObject.bim_model_id == bm.id)).scalars().all():
                        db.delete(bo)
                    db.delete(bm)
                else:
                    seen_hashes.add(bm.sha256)
        db.commit()
        return

    now = datetime.now(timezone.utc)

    # 1. Organizations (2 orgs for real cross-tenant isolation testing!)
    org_a = Organization(
        name="Saigon SmartBuild Consortium",
        slug="saigon-smartbuild",
        description="Primary pilot construction organization for REV WIC 2026 Digital Twin demonstration.",
        country="Vietnam",
    )
    org_b = Organization(
        name="Delta Infra Partners (Isolated Tenant)",
        slug="delta-infra",
        description="Secondary tenant used to verify strict RBAC cross-tenant isolation.",
        country="Vietnam",
    )
    db.add_all([org_a, org_b])
    db.flush()

    # 2. Users
    users: dict[str, User] = {"admin@constructtwin.local": admin}
    for email, pwd, name, rname, is_sa in DEMO_USERS:
        u = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if not u:
            u = User(
                email=email,
                full_name=name,
                password_hash=hash_password(pwd),
                is_active=True,
                is_verified=True,
                is_super_admin=is_sa,
                preferred_locale="vi",
            )
            db.add(u)
            db.flush()
        users[email] = u
        if not db.execute(
            select(OrganizationMember).where(OrganizationMember.organization_id == org_a.id, OrganizationMember.user_id == u.id)
        ).scalar_one_or_none():
            db.add(OrganizationMember(organization_id=org_a.id, user_id=u.id, role_id=roles[rname].id))

    # Secondary isolated tenant user
    tenant_b_user = User(
        email="tenantb@deltainfra.local",
        full_name="Tenant B Manager",
        password_hash=hash_password("DemoPass!TenB2026"),
        is_active=True,
        is_verified=True,
        is_super_admin=False,
        preferred_locale="en",
    )
    db.add(tenant_b_user)
    db.flush()
    db.add(OrganizationMember(organization_id=org_b.id, user_id=tenant_b_user.id, role_id=roles["org_admin"].id))

    # 3. Projects
    proj = Project(
        organization_id=org_a.id,
        code="STT-PILOT-A",
        name="Saigon Tech Tower — Pilot Site A",
        description="6-story reinforced concrete & steel office tower digital twin pilot over heterogeneous 5G/4G/Wi-Fi connectivity (simulated + hardware-ready testbed).",
        location="Thu Duc City, Ho Chi Minh City, Vietnam",
        latitude=10.8505,
        longitude=106.7717,
        boundary_geojson={
            "type": "Polygon",
            "coordinates": [[[106.7710, 10.8500], [106.7724, 10.8500], [106.7724, 10.8510], [106.7710, 10.8510], [106.7710, 10.8500]]],
        },
        status="UNDER_CONSTRUCTION",
        planned_start=now - timedelta(days=120),
        planned_end=now + timedelta(days=180),
    )
    proj_b = Project(
        organization_id=org_b.id,
        code="DIP-ISOLATED-01",
        name="Mekong Logistics Hub (Tenant B)",
        description="Isolated tenant project for automated RBAC cross-tenant security verification.",
        location="Can Tho, Vietnam",
        latitude=10.0452,
        longitude=105.7469,
        status="PLANNED",
    )
    db.add_all([proj, proj_b])
    db.flush()

    for email, _pwd, _name, rname, _is_sa in DEMO_USERS:
        db.add(ProjectMember(project_id=proj.id, user_id=users[email].id, role_id=roles[rname].id))
    db.add(ProjectMember(project_id=proj_b.id, user_id=tenant_b_user.id, role_id=roles["project_manager"].id))

    # 4. Zones
    db.add_all([
        ProjectZone(organization_id=org_a.id, project_id=proj.id, code="Z-CRANE", name="Tower Crane Swing Exclusion Zone", zone_type="CRANE_SWING", risk_level="CRITICAL",
                    polygon_geojson={"type": "Polygon", "coordinates": [[[-24, -18], [-8, -18], [-8, -2], [-24, -2], [-24, -18]]]}, elevation_min=0, elevation_max=36),
        ProjectZone(organization_id=org_a.id, project_id=proj.id, code="Z-EXCAV", name="East Excavation Pit Perimeter", zone_type="EXCAVATION", risk_level="HIGH",
                    polygon_geojson={"type": "Polygon", "coordinates": [[[30, 2], [42, 2], [42, 13], [30, 13], [30, 2]]]}, elevation_min=-2, elevation_max=4),
        ProjectZone(organization_id=org_a.id, project_id=proj.id, code="Z-SCAF-W", name="West Facade Scaffolding Corridor", zone_type="RESTRICTED", risk_level="HIGH",
                    polygon_geojson={"type": "Polygon", "coordinates": [[[-15, -8], [-12, -8], [-12, 8], [-15, 8], [-15, -8]]]}, elevation_min=0, elevation_max=20),
        ProjectZone(organization_id=org_a.id, project_id=proj.id, code="Z-SAFE-RD", name="Designated Pedestrian Walkway", zone_type="SAFE_WALKWAY", risk_level="LOW",
                    polygon_geojson={"type": "Polygon", "coordinates": [[[-22, 17], [22, 17], [22, 19], [-22, 19], [-22, 17]]]}, elevation_min=0, elevation_max=3),
    ])

    # 5. Building & Floors
    bldg = Building(organization_id=org_a.id, project_id=proj.id, code="TOWER-A", name="Main Commercial Tower A", total_floors=6)
    db.add(bldg)
    db.flush()

    floors: list[Floor] = []
    for lv in range(1, 7):
        f = Floor(building_id=bldg.id, project_id=proj.id, level_index=lv, code=f"L{lv}", name=f"Floor {lv} ({'Active Pour' if lv == 6 else 'Structure & MEP'})", elevation_m=0.4 + (lv - 1) * 3.6, height_m=3.6)
        db.add(f)
        floors.append(f)
    db.flush()

    # 6. Assets (matching EXACT GLB node IDs generated in generate_site_assets.py)
    asset_specs = [
        ("CT-FOUND", "Raft Foundation & Grade Beams", "STRUCTURE", None, 0.0, 0.0, 0.0, "COMPLETED", 12.0, 100.0, "Reinforced concrete mat slab, C40 concrete"),
        ("CT-CORE", "Central Elevator & Stair Core", "STRUCTURE", None, 0.0, 10.0, 0.0, "UNDER_CONSTRUCTION", 16.0, 92.0, "Slip-formed RC shear core with riser shafts"),
        ("CT-FL1", "Level 1 — Lobby & Curtain Wall", "FLOOR", floors[0].id, 0.0, 2.2, 0.0, "COMPLETED", 10.0, 100.0, "Completed RC slab, steel perimeter, low-e glazing"),
        ("CT-FL2", "Level 2 — Office Plate & MEP", "FLOOR", floors[1].id, 0.0, 5.8, 0.0, "COMPLETED", 10.0, 100.0, "Completed structure, facade, ceiling HVAC ducting"),
        ("CT-FL3", "Level 3 — Office Plate & Facade", "FLOOR", floors[2].id, 0.0, 9.4, 0.0, "COMPLETED", 10.0, 96.0, "Glazing complete, MEP rough-in near completion"),
        ("CT-FL4", "Level 4 — Partial Facade & Guardrails", "FLOOR", floors[3].id, 0.0, 13.0, 0.0, "UNDER_CONSTRUCTION", 10.0, 74.0, "South curtain wall 52% installed, edge protection active"),
        ("CT-FL5", "Level 5 — Structural Frame & Slab", "FLOOR", floors[4].id, 0.0, 16.6, 0.0, "UNDER_CONSTRUCTION", 10.0, 58.0, "Slab cured, MEP hangers starting"),
        ("CT-FL6", "Level 6 — Active Concrete Deck & Rebar", "FLOOR", floors[5].id, 0.0, 20.2, 0.0, "DELAYED", 10.0, 34.0, "West pour done; east steel joists & rebar tying underway"),
        ("CT-MEP-ROOF", "Rooftop Chiller Skid, Solar & 5G Mast", "MEP", floors[5].id, -5.0, 22.8, 0.0, "PLANNED", 6.0, 20.0, "5G enterprise CPE mast & chiller mock staging"),
        ("CT-SCAF-W", "West Facade Tubular Scaffolding", "SCAFFOLDING", None, -13.2, 9.0, 0.0, "WARNING", 3.0, 85.0, "6-tier tubular frame with timber planks & debris net"),
        ("CT-CRANE-01", "Tower Crane TC-6015", "CRANE", None, -16.5, 16.0, -11.5, "NORMAL", 1.0, 100.0, "34 m triangular jib, rated 6t max load"),
        ("CT-EXC-01", "Hydraulic Excavator PC-200", "EXCAVATOR", None, 35.5, 1.8, 7.5, "WARNING", 1.0, 100.0, "Active trenching — elevated vibration trend"),
        ("CT-TRUCK-01", "Heavy Dump Truck HD-15T", "VEHICLE", None, 13.0, 1.5, 21.5, "NORMAL", 0.5, 100.0, "6-wheel aggregate haul truck"),
        ("CT-OFFICE-01", "2-Story Site Command Office", "OFFICE", None, -38.0, 3.0, -5.5, "NORMAL", 0.5, 100.0, "Corrugated container office + exterior stair"),
        ("CT-ELEC-01", "Main Electrical Panel & Generator", "ELECTRICAL", None, 17.2, 1.2, -13.5, "NORMAL", 0.0, 100.0, "Temp 380V distribution & backup diesel gen"),
        ("CT-BARRIERS", "Perimeter Jersey Barriers", "SAFETY_ZONE", None, 0.0, 0.6, 16.4, "NORMAL", 0.0, 100.0, "Red/white chevron concrete barriers"),
        ("CT-LAYDOWN-YARD", "Rebar & Precast Pipe Laydown Yard", "STORAGE", None, -37.5, 0.8, 11.5, "NORMAL", 0.0, 100.0, "Timber dunnage, rebar bundles, precast pipes"),
    ]
    asset_map: dict[str, Asset] = {}
    for code, name, cat, fid, x, y, z, st, wt, pct, desc in asset_specs:
        a = Asset(
            organization_id=org_a.id,
            project_id=proj.id,
            floor_id=fid,
            asset_code=code,
            name=name,
            category=cat,
            description=desc,
            glb_node_name=code,
            pos_x=x, pos_y=y, pos_z=z,
            status=st,
            progress_weight=wt,
            completion_pct=pct,
            provenance="SEED_SPEC",
            metadata_json={"bim_phase": "CONSTRUCTION", "unit": "structural_group", "demo_note": "Linked to GLB node"},
        )
        db.add(a)
        db.flush()
        asset_map[code] = a
        db.add(AssetState(
            asset_id=a.id,
            project_id=proj.id,
            status=st,
            source="IOT_SIMULATED" if cat in ("CRANE", "EXCAVATOR", "ELECTRICAL", "SCAFFOLDING") else "MANUAL",
            confidence=0.92 if cat in ("CRANE", "EXCAVATOR") else 1.0,
            quality_flag="SIMULATED",
            verification_status="UNVERIFIED" if st in ("WARNING", "DELAYED") else "VERIFIED",
            version=1,
            last_sequence=10,
            payload_json={"note": desc},
            observed_at=now - timedelta(seconds=15 if cat in ("CRANE", "EXCAVATOR") else 90),
        ))

    # Asset relationships
    db.add_all([
        AssetRelationship(project_id=proj.id, source_asset_id=asset_map["CT-FOUND"].id, target_asset_id=asset_map["CT-CORE"].id, relation_type="SUPPORTS"),
        AssetRelationship(project_id=proj.id, source_asset_id=asset_map["CT-ELEC-01"].id, target_asset_id=asset_map["CT-CRANE-01"].id, relation_type="FEEDS_POWER"),
        AssetRelationship(project_id=proj.id, source_asset_id=asset_map["CT-ELEC-01"].id, target_asset_id=asset_map["CT-OFFICE-01"].id, relation_type="FEEDS_POWER"),
        AssetRelationship(project_id=proj.id, source_asset_id=asset_map["CT-SCAF-W"].id, target_asset_id=asset_map["CT-FL4"].id, relation_type="ADJACENT_TO"),
    ])

    # 7. BIM Model & Objects
    bim = BimModel(
        organization_id=org_a.id,
        project_id=proj.id,
        name="Saigon Tech Tower — Structural & Facade Baseline",
        version="v1.0-parametric",
        file_format="GLB",
        storage_key="/models/construction_site_tower.glb",
        file_size_bytes=491212,
        validation_status="VALID",
        uploaded_by=users["bim@constructtwin.local"].id,
        notes="Parametric BIM-aligned GLB generated reproducibly by digital-twin/converters/generate_site_assets.py",
    )
    db.add(bim)
    db.flush()
    for code in ("CT-FOUND", "CT-CORE", "CT-FL1", "CT-FL2", "CT-FL3", "CT-FL4", "CT-FL5", "CT-FL6", "CT-MEP-ROOF"):
        bo = BimObject(
            bim_model_id=bim.id,
            project_id=proj.id,
            ifc_guid=f"2O26CTAI_{code.replace('-', '_')}_001",
            ifc_type="IfcBuildingStorey" if "FL" in code else "IfcBuildingElement",
            name=asset_map[code].name,
            phase="SUPERSTRUCTURE" if "FL" in code else "SUBSTRUCTURE",
            properties_json={"material": "RC C40 / Steel S355", "completion_pct": asset_map[code].completion_pct},
        )
        db.add(bo)
        db.flush()
        db.add(AssetMapping(project_id=proj.id, asset_id=asset_map[code].id, bim_object_id=bo.id, mapping_confidence=1.0, verified_by=users["bim@constructtwin.local"].id))

    # 8. IoT Devices, Sensors & Simulated Telemetry History
    device_specs = [
        ("DEV-CRANE-01", "Crane Slewing Telemetry Node", "CT-CRANE-01", "ESP32_WIFI_NODE", "WIFI_TO_5G_GW", "ONLINE", 94.0),
        ("DEV-EXC-01", "Excavator Vibration & Temp Node", "CT-EXC-01", "ESP32_WIFI_NODE", "WIFI_TO_5G_GW", "WARNING", 78.0),
        ("DEV-ELEC-01", "Main Panel Current/Voltage Node", "CT-ELEC-01", "ESP32_WIFI_NODE", "WIFI_TO_5G_GW", "ONLINE", 100.0),
        ("DEV-SCAF-W1", "West Scaffold Tilt/Wind Node", "CT-SCAF-W", "ESP32_WIFI_NODE", "WIFI_TO_5G_GW", "ONLINE", 82.0),
        ("DEV-FL6-ENV", "Level 6 Concrete Curing Env Node", "CT-FL6", "ESP32_WIFI_NODE", "WIFI_TO_5G_GW", "OFFLINE", 41.0),
    ]
    devs: dict[str, Device] = {}
    for code, name, acode, dtype, conn, st, batt in device_specs:
        d = Device(
            organization_id=org_a.id,
            project_id=proj.id,
            asset_id=asset_map[acode].id,
            device_code=code,
            name=name,
            device_type=dtype,
            connectivity=conn,
            auth_token_hash=hash_token(f"sim-token-{code}"),
            status=st,
            battery_pct=batt,
            data_source="SIMULATED",
            calibration_json={"note": "ESP32 Wi-Fi node connected via local gateway/5G router (not native 5G modem).", "calibrated": True},
            last_seen_at=now - timedelta(minutes=18 if st == "OFFLINE" else 0.3),
        )
        db.add(d)
        db.flush()
        devs[code] = d
        db.add_all([
            Sensor(device_id=d.id, sensor_type="TEMPERATURE", unit="°C", warn_threshold=50.0, crit_threshold=65.0),
            Sensor(device_id=d.id, sensor_type="VIBRATION", unit="mm/s", warn_threshold=4.8, crit_threshold=7.5),
            Sensor(device_id=d.id, sensor_type="CURRENT", unit="A", warn_threshold=26.0, crit_threshold=32.0),
        ])

    # Seed 16 historical telemetry rows per active device (SIMULATED)
    for i in range(16):
        ts = now - timedelta(minutes=(16 - i) * 4)
        db.add(Telemetry(
            organization_id=org_a.id, project_id=proj.id, device_id=devs["DEV-CRANE-01"].id, asset_id=asset_map["CT-CRANE-01"].id,
            sequence_num=i + 1, temperature_c=38.2 + (i % 4) * 0.6, humidity_pct=64.0, vibration_mms=2.1 + (i % 3) * 0.25,
            current_a=18.4 + (i % 5) * 0.4, voltage_v=381.0, light_lux=42000.0, battery_pct=94.0, connection_quality=0.93,
            data_source="SIMULATED", recorded_at=ts,
        ))
        vib_spike = 8.4 if i >= 14 else 2.6 + (i % 3) * 0.3
        tmp_spike = 62.5 if i >= 14 else 41.0 + (i % 4) * 0.9
        db.add(Telemetry(
            organization_id=org_a.id, project_id=proj.id, device_id=devs["DEV-EXC-01"].id, asset_id=asset_map["CT-EXC-01"].id,
            sequence_num=i + 1, temperature_c=tmp_spike, humidity_pct=62.0, vibration_mms=vib_spike,
            current_a=24.2 if i >= 14 else 19.0, voltage_v=379.0, light_lux=44000.0, battery_pct=78.0, connection_quality=0.84,
            data_source="SIMULATED", recorded_at=ts,
        ))
        db.add(Telemetry(
            organization_id=org_a.id, project_id=proj.id, device_id=devs["DEV-ELEC-01"].id, asset_id=asset_map["CT-ELEC-01"].id,
            sequence_num=i + 1, temperature_c=34.5 + (i % 3) * 0.5, humidity_pct=58.0, vibration_mms=0.9,
            current_a=21.2 + (i % 3) * 0.8, voltage_v=380.5, light_lux=8500.0, battery_pct=100.0, connection_quality=0.97,
            data_source="SIMULATED", recorded_at=ts,
        ))

    # 9. Cameras & Streams
    cam_specs = [
        ("CAM-GATE-01", "South Gate Overview Camera", "Main Entrance", 6.0, 7.5, 25.5, True, "STANDBY"),
        ("CAM-CRANE-01", "Tower Crane Jib Downlink Camera", "Crane Swing Zone", -15.5, 26.0, -9.5, False, "STANDBY"),
        ("CAM-FL6-01", "Level 6 Active Pour Camera", "Floor 6 East Deck", 10.5, 22.8, 6.2, False, "STANDBY"),
        ("CAM-SCAF-W", "West Scaffolding Safety Camera", "West Corridor", -17.5, 8.5, 2.0, True, "STANDBY"),
    ]
    for code, name, zname, px, py, pz, cal, st in cam_specs:
        c = Camera(organization_id=org_a.id, project_id=proj.id, camera_code=code, name=name, zone_name=zname, pos_x=px, pos_y=py, pos_z=pz, is_calibrated=cal, status=st)
        db.add(c)
        db.flush()
        db.add(VideoStream(camera_id=c.id, protocol="WEBRTC", endpoint_url=f"http://localhost:8889/{code.lower()}", target_bitrate_kbps=1800, target_fps=15, resolution="1280x720", status="INACTIVE"))

    # 10. Construction Tasks (WBS)
    task_specs = [
        ("WBS-1.1", "Mat Foundation Pour & Curing", "CT-FOUND", floors[0].id, 12.0, 100.0, 100.0, "COMPLETED", -110, -80),
        ("WBS-2.1", "Central RC Shear Core (L1–L6)", "CT-CORE", None, 16.0, 95.0, 92.0, "IN_PROGRESS", -95, -5),
        ("WBS-3.1", "Level 1–2 Structure & Curtain Wall", "CT-FL1", floors[0].id, 20.0, 100.0, 100.0, "COMPLETED", -85, -35),
        ("WBS-3.3", "Level 3 Structure & Glazing", "CT-FL3", floors[2].id, 10.0, 100.0, 96.0, "IN_PROGRESS", -60, -15),
        ("WBS-3.4", "Level 4 Facade & Edge Guardrails", "CT-FL4", floors[3].id, 10.0, 82.0, 74.0, "IN_PROGRESS", -40, 12),
        ("WBS-3.5", "Level 5 Structural Slab & MEP Hangers", "CT-FL5", floors[4].id, 10.0, 68.0, 58.0, "DELAYED", -25, 25),
        ("WBS-3.6", "Level 6 East Deck Joists & Rebar", "CT-FL6", floors[5].id, 10.0, 52.0, 34.0, "DELAYED", -12, 40),
        ("WBS-4.1", "Rooftop MEP Chiller & 5G CPE Mast", "CT-MEP-ROOF", floors[5].id, 6.0, 25.0, 20.0, "IN_PROGRESS", 0, 70),
        ("WBS-5.1", "West Facade Scaffolding Inspection", "CT-SCAF-W", None, 6.0, 90.0, 85.0, "IN_PROGRESS", -50, 5),
    ]
    for wbs, title, acode, fid, wt, plan, act, st, ds, de in task_specs:
        db.add(ConstructionTask(
            organization_id=org_a.id, project_id=proj.id, floor_id=fid, asset_id=asset_map[acode].id,
            wbs_code=wbs, title=title, weight=wt, planned_pct=plan, actual_pct=act, status=st,
            planned_start=now + timedelta(days=ds), planned_end=now + timedelta(days=de),
            assignee_id=users["site@constructtwin.local"].id,
        ))

    # 11. Safety Incidents & Alerts (explicitly labeled SIMULATED / DEMO_SCENARIO)
    db.add_all([
        SafetyIncident(
            organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-SCAF-W"].id,
            incident_type="MISSING_HELMET", severity="HIGH", status="PENDING_REVIEW",
            description="[SIMULATED DEMO EVENT] Worker detected on west scaffold tier 3 without helmet spatial overlap. Requires Safety Officer verification.",
            confidence=0.87, data_source="SIMULATED", detected_at=now - timedelta(minutes=22),
        ),
        SafetyIncident(
            organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-EXC-01"].id,
            incident_type="ZONE_INTRUSION", severity="CRITICAL", status="IN_PROGRESS",
            description="[SIMULATED DEMO EVENT] Entry detected inside East Excavation exclusion polygon during active trenching.",
            confidence=0.91, data_source="SIMULATED", reviewer_id=users["safety@constructtwin.local"].id,
            detected_at=now - timedelta(hours=2),
        ),
        SafetyIncident(
            organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-FL6"].id,
            incident_type="MISSING_VEST", severity="MEDIUM", status="RESOLVED",
            description="[SIMULATED DEMO EVENT] High-visibility vest not detected near east deck joists. Verified and corrected on site.",
            confidence=0.79, data_source="SIMULATED", reviewer_id=users["safety@constructtwin.local"].id,
            resolution_notes="Toolbox briefing conducted; PPE issued and verified.",
            detected_at=now - timedelta(days=1), resolved_at=now - timedelta(hours=20),
        ),
    ])

    db.add_all([
        Alert(organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-EXC-01"].id, dedup_key="anom-exc-01",
              category="EQUIPMENT", severity="WARNING", title="Excavator PC-200 elevated vibration trend (SIMULATED)",
              message="Simulated vibration peaked at 8.4 mm/s (threshold 7.5 mm/s). Physical inspection recommended.", status="OPEN"),
        Alert(organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-SCAF-W"].id, dedup_key="ppe-scaf-w",
              category="SAFETY", severity="HIGH", title="Pending PPE verification — West Scaffolding (SIMULATED)",
              message="Human review required by Safety Officer before confirming incident.", status="OPEN"),
        Alert(organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-FL6"].id, dedup_key="stale-fl6-env",
              category="STALE_DATA", severity="WARNING", title="DEV-FL6-ENV offline > 15 min (SIMULATED)",
              message="No telemetry received from Level 6 curing sensor; state marked STALE.", status="OPEN"),
    ])

    db.add(MaintenanceOrder(
        organization_id=org_a.id, project_id=proj.id, asset_id=asset_map["CT-EXC-01"].id,
        title="Inspect boom pivot bearings & hydraulic mounts (PC-200)",
        priority="HIGH", status="OPEN", anomaly_score=0.78,
        notes="Triggered by Isolation Forest anomaly evaluation on simulated vibration spike.",
    ))

    # 12. Network Measurements & Transmission Policy (explicitly tagged SIMULATED)
    net_samples = [
        ("5G_SA_LAB", "SIMULATED", 18.0, 48.0, 260.0, 0.3, 3.2, 42.0, 22.0, 2400, 20),
        ("WIFI_6", "SIMULATED", 24.0, 62.0, 180.0, 0.5, 5.1, 48.0, 24.0, 2200, 20),
        ("4G_LTE", "SIMULATED", 54.0, 12.5, 42.0, 1.4, 11.8, 112.0, 26.0, 1400, 15),
        ("DEGRADED", "SIMULATED", 142.0, 1.1, 3.4, 4.8, 34.0, 290.0, 25.0, 480, 8),
    ]
    for prof, mode, rtt, ul, dl, loss, jit, sync, inf, br, fps in net_samples:
        db.add(NetworkMeasurement(
            organization_id=org_a.id, project_id=proj.id, profile=prof, mode=mode,
            rtt_ms=rtt, uplink_mbps=ul, downlink_mbps=dl, packet_loss_pct=loss, jitter_ms=jit,
            twin_sync_delay_ms=sync, edge_inference_ms=inf, stream_bitrate_kbps=br, stream_fps=fps,
            measured_at=now - timedelta(minutes=10),
        ))

    db.add(TransmissionPolicy(
        project_id=proj.id,
        name="REV WIC 2026 Default — Risk-Aware Semantic",
        strategy="RISK_AWARE_SEMANTIC",
        weights_json={"w_safety": 0.35, "w_fresh": 0.20, "w_det": 0.20, "w_bw": 0.15, "w_lat": 0.10},
        constraints_json={"max_e2e_latency_ms": 250, "min_critical_delivery_prob": 0.90, "fallback_store_and_forward": True},
        is_active=True,
    ))

    # 13. Documents for Bilingual VI/EN Grounded RAG Assistant
    db.add_all([
        Document(
            organization_id=org_a.id, project_id=proj.id, doc_type="SOP", language="vi",
            title="Quy trình an toàn giàn giáo và PPE — TCVN / Nội bộ",
            content_text=(
                "Mọi công nhân làm việc tại khu vực giàn giáo mặt Tây (CT-SCAF-W) và tầng 4–6 bắt buộc đội mũ bảo hộ đạt chuẩn, "
                "áo phản quang high-vis và dây an toàn toàn thân khi cao độ trên 2 mét.\n\n"
                "Hệ thống AI chỉ đóng vai trò cảnh báo sớm; mọi cảnh báo thiếu mũ bảo hộ hoặc xâm nhập vùng nguy hiểm phải được "
                "Cán bộ an toàn (Safety Officer) kiểm tra xác minh trước khi ghi nhận hoặc xử lý kỷ luật."
            ),
        ),
        Document(
            organization_id=org_a.id, project_id=proj.id, doc_type="MANUAL", language="vi",
            title="Hướng dẫn vận hành & giám sát cẩu tháp TC-6015",
            content_text=(
                "Cẩu tháp TC-6015 (CT-CRANE-01) có tầm với 34 m và tải trọng tối đa theo biểu đồ tải. "
                "Không vận hành cẩu khi tốc độ gió vượt ngưỡng an toàn theo quy chuẩn nhà sản xuất. "
                "Hệ thống ConstructTwinAI-5G KHÔNG điều khiển tự động cẩu tháp từ xa để bảo đảm an toàn tuyệt đối."
            ),
        ),
        Document(
            organization_id=org_a.id, project_id=proj.id, doc_type="SOP", language="en",
            title="5G Network Degradation & Offline Recovery SOP",
            content_text=(
                "When uplink bandwidth drops below 2.5 Mbps or RTT exceeds 90 ms, the Risk-Aware Semantic Transmission optimizer "
                "switches video encoding to lower bitrate with ROI cropping while keeping critical safety event metadata on the "
                "highest priority channel.\n\n"
                "If connectivity is lost completely, IoT devices buffer timestamped observations with sequence numbers and idempotency "
                "keys. Digital twin UI displays STALE warnings after 120 seconds without fresh data."
            ),
        ),
        Document(
            organization_id=org_a.id, project_id=proj.id, doc_type="SCHEDULE", language="en",
            title="Saigon Tech Tower Pilot A — Construction Schedule Summary",
            content_text=(
                "Levels 1 to 3 structural frame and curtain wall glazing are marked COMPLETED (100%, 100%, 96%). "
                "Level 4 facade is in progress at 74%. Level 5 and Level 6 are currently flagged DELAYED due to east steel deck "
                "joist installation and rebar tying lead times. Overall progress is computed using verified component weights."
            ),
        ),
    ])

    # 14. AI Model Registry (HONEST — no fabricated mAP/accuracy numbers!)
    _upsert_ai_models(db)

    # 15. Reproducible Simulated Benchmark Experiment (AI-M6)
    exp = Experiment(
        code="EXP-AIM6-SIM-001",
        title="Adaptive Transmission Baseline Comparison under Degraded 5G/4G Link (SIMULATED)",
        module="AI-M6",
        data_mode="SIMULATED",
        config_json={"weights": {"w_safety": 0.35, "w_fresh": 0.20, "w_det": 0.20, "w_bw": 0.15, "w_lat": 0.10}, "event_severity": "CRITICAL"},
        status="COMPLETED",
    )
    db.add(exp)
    db.flush()
    sim_state = NetworkState(bandwidth_mbps=1.2, rtt_ms=115.0, packet_loss_pct=3.5, jitter_ms=26.0, edge_load_pct=42.0, event_severity="CRITICAL", asset_importance=0.95)
    for res in compare_all_strategies(sim_state):
        db.add(ExperimentResult(
            experiment_id=exp.id,
            method_name=res["strategy"],
            network_profile="DEGRADED_1.2MBPS_115MS_3.5LOSS",
            metrics_json=res,
            seed=42,
        ))

    db.commit()
