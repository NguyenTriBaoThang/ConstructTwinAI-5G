# ConstructTwinAI-5G — Honest Project Status Matrix

Last updated: `2026-12-28`

Status labels:
- **IMPLEMENTED** — Real working code in repository.
- **TESTED** — Verified by automated tests or reproducible script output.
- **EXPERIMENTAL** — Functional prototype/adapter requiring further field validation or weights.
- **SIMULATED** — Driven by deterministic or synthetic simulation data (explicitly labeled in UI/API).
- **PLANNED** — Architecture documented / scaffolded; implementation scheduled for future phase.
- **BLOCKED** — Blocked by missing hardware, dataset, or external environment.

| Module / Feature | Status | Notes & Evidence |
| :--- | :--- | :--- |
| Monorepo Structure & DevOps Config | `IMPLEMENTED` | Full directory layout, `docker-compose.yml` (profiles), `Makefile`, `.env.example`, Nginx, Prometheus |
| PostgreSQL / TimescaleDB / PostGIS / pgvector Stack | `IMPLEMENTED` | Docker init SQL + SQLAlchemy 2.0 ORM (38+ entities) + Alembic config; local SQLite dev fallback verified |
| Authentication (Argon2id, JWT rotation, TOTP MFA, lockout) | `TESTED` | Implemented in `services/api/app/core/security.py` & `routers/auth.py`; pytest verified |
| RBAC (10 roles) & Multi-Tenant Isolation | `TESTED` | Enforced on backend endpoints + automated cross-tenant rejection test |
| Realistic PBR 3D GLB Construction Site Assets | `IMPLEMENTED` | 6 multi-part GLB assets (31,728 tris, 1.25 MB, embedded PBR textures) generated reproducibly |
| Interactive 3D Digital Twin Viewer (R3F) | `IMPLEMENTED` | Floor isolation, exploded view, zones, heatmap, distance measure, GLB import, live WS sync |
| Public Landing Page (`/`) & Live Demo (`/demo`) | `IMPLEMENTED` | Cinematic 3D hero, bilingual VI/EN switcher, reduced-motion accessibility |
| All 31 Application Routes (Next.js App Router) | `IMPLEMENTED` | Public, Dashboard, Project Ops, Research Center, and Admin consoles |
| BIM/IFC Upload & Real Parser | `TESTED` | Real ISO 10303-21 `.ifc` STEP parser (`ifc_parser.py`, auto-delegates to `IfcOpenShell` if installed) + SHA-256 verification + `sample_saigon_tower.ifc` |
| Construction Progress & WBS | `TESTED` | Component-weighted formula + engineer verify workflow synced to Digital Twin |
| AI-M1 Real CV Inference (Webcam/Photo) | `TESTED` / `EXPERIMENTAL` | Real OpenCV 5.1 HOG People Detector on actual pixels (`cv_detector.py`, `POST /cv/detect`) + auto-uses YOLO `*.pt` in `ai/weights/`; PPE weights not bundled (zero fabrication) |
| Real 5G/4G/Wi-Fi Browser Probe (`MEASURED`) | `TESTED` | Real echo ping/upload/download measuring RTT, jitter, loss, UL/DL Mbps (`probe-record` saves `mode: MEASURED` feeding `LYAPUNOV_SEMANTIC`) |
| Offline Store-and-Forward Queue | `TESTED` | Real `localStorage` offline buffer + reconnect flush with idempotency dedup + `OUTAGE_BLACKOUT` trace proof (`100%` recovery vs drops on baselines) |
| Real CSV Telemetry Import | `TESTED` | `POST /telemetry/import-csv` parses SD-card logger dumps + `AI-M7` dedup + `sample_telemetry_import.csv` |
| AI-M2 Tracking & Restricted Zones | `TESTED` | `ByteTrackLite` 2-stage Kalman tracker (recovers occluded low-score detections) + `TemporalAlertDebouncer` + ray-casting polygon intrusion |
| AI-M3 Real Visual Change Detection & WBS | `TESTED` | Real OpenCV ORB + RANSAC Homography Before/After photo change heatmap (`visual_change.py`) + engineer-verified component progress weights |
| AI-M4 3D Reconstruction / Gaussian Splatting | `PLANNED` | Documented module only; scale/RMSE validation required |
| AI-M5 Equipment Anomaly Detection | `TESTED` | Ensemble `IsolationForest + Robust MAD + Page-CUSUM` drift + conformal-style empirical tail p-value (no RUL claims) |
| AI-M6 v3 Lyapunov 5G + KKT Slicer + Wilcoxon | `TESTED` / `SIMULATED` | Drift-Plus-Penalty + `AoI` + Exact KKT eMBB/URLLC/mMTC multi-slice allocator + 20-seed Wilcoxon (`p < 0.001 ***`, `SIMULATED`) + real `MEASURED` browser probe |
| Live WebSocket 3D Twin Sync + Live Demo Auditor | `TESTED` | Thread-safe `run_coroutine_threadsafe` push + measured sync latency (ms) + `tests/e2e/verify_live_demo.py` verifying all 33 routes & 6 GLBs |
| Literature Review & `#cong-nghe-5g` Dossier | `IMPLEMENTED` | 8 verified Q1/Q2/A* citations (`research/literature-review/LITERATURE_REVIEW.md`) + `docs/competition/REV_WIC_2026_5G_DEEP_DIVE.md` |
| AI-M7 Digital Twin State Fusion | `TESTED` | Idempotency dedup, out-of-order check, reliability weighting, staleness flags |
| AI-M8 Bilingual VI/EN RAG Assistant | `TESTED` | RBAC-scoped TF-IDF cosine retrieval, source citations, prompt-injection refusal guard |
| IoT MQTT Bridge & ESP32 Reference Firmware | `IMPLEMENTED` / `SIMULATED` | Mosquitto config + simulator (`SIMULATED`) + ESP32 Wi-Fi-to-5G-gateway firmware |
| Real 5G Cellular / Open5GS Lab Measurements | `PLANNED` | Open5GS/UERANSIM/ns-3 guides added; no real commercial 5G field metrics claimed |
| MediaMTX WebRTC Live Video Ingestion | `IMPLEMENTED` | Optional Docker Compose `streaming` profile + camera registry UI |
| PDF & CSV Report Generation | `TESTED` | Real `reportlab` PDF and UTF-8 CSV exports from persisted DB records |
| GitHub Actions CI | `IMPLEMENTED` | `.github/workflows/ci.yml` (pytest, typecheck, build) |
| Real-World User Surveys / Field Trials | `PLANNED` | Zero fabricated survey responses |
| Autonomous Machinery Control | `EXCLUDED` | Intentionally prohibited for safety |
