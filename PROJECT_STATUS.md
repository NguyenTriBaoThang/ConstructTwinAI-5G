# ConstructTwinAI-5G — Honest Project Status Matrix

Last updated: `2026-12-31`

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
| Interactive 3D Digital Twin Viewer (R3F) & Asset Graph | `TESTED` | Floor isolation, exploded view, 4D schedule (M1–M6), 3D 3GPP 5G RF SINR (`InstancedMesh`), 3D 5G Walk-Test, collapsible HUD, GPU billboard markers, live WS sync & clickable **Asset Relationship Graph** |
| Geospatial 3D GIS Twin (`MapLibre GL JS`) | `TESTED` | 100% offline dark architectural vector style at `10.8505°N, 106.7717°E` with 3D extruded buildings, 3-sector 5G `n78` cones, hazard polygons, live assets & RFC 7946 `.geojson` export |
| Public Landing Page (`/`) & Live Demo (`/demo`) | `IMPLEMENTED` | Cinematic 3D hero, bilingual VI/EN switcher, reduced-motion accessibility |
| All 31 Application Routes (Next.js App Router) | `IMPLEMENTED` | Public, Dashboard, Project Ops, Research Center, and Admin consoles |
| BIM/IFC Upload & Real Parser | `TESTED` | Real ISO 10303-21 `.ifc` STEP parser (`ifc_parser.py`, auto-delegates to `IfcOpenShell` if installed) + SHA-256 verification + `sample_saigon_tower.ifc` |
| Construction Progress & WBS | `TESTED` | Component-weighted formula + engineer verify workflow synced to Digital Twin |
| AI-M1 Real Neural PPE Detection (Webcam/Photo) | `TESTED` / `EXPERIMENTAL` | Real **ONNX Runtime (`1.32.0`) Construction-PPE YOLOv8n (`CC-BY-4.0`, 10 classes: Hardhat, Safety Vest, Person, Machinery, Vehicle)** + spatial helmet/vest compliance + YOLOX-Nano fallback (`cv_detector.py`); upstream publishes no held-out mAP (Safety Officer verification required) |
| Real 5G/4G/Wi-Fi Browser Probe (`MEASURED`) | `TESTED` | Real echo ping/upload/download measuring RTT, jitter, loss, UL/DL Mbps (`probe-record` saves `mode: MEASURED` feeding `LYAPUNOV_SEMANTIC`) |
| Offline Store-and-Forward Queue | `TESTED` | Real `localStorage` offline buffer + reconnect flush with idempotency dedup + `OUTAGE_BLACKOUT` trace proof (`100%` recovery vs drops on baselines) |
| Real CSV Telemetry Import | `TESTED` | `POST /telemetry/import-csv` parses SD-card logger dumps + `AI-M7` dedup + `sample_telemetry_import.csv` |
| AI-M2 Tracking & Restricted Zones | `TESTED` | `ByteTrackLite` 2-stage Kalman tracker (recovers occluded low-score detections) + `TemporalAlertDebouncer` + ray-casting polygon intrusion |
| AI-M3 Real Visual Change Detection & WBS | `TESTED` | Real OpenCV ORB + RANSAC Homography Before/After photo change heatmap (`visual_change.py`) + engineer-verified component progress weights |
| AI-M4 3D Reconstruction / Gaussian Splatting | `PLANNED` | Documented module only; scale/RMSE validation required |
| AI-M5 Equipment Anomaly & rFFT Spectral Diagnostics | `TESTED` | Ensemble `IsolationForest + Robust MAD + Page-CUSUM` drift + **real NumPy `rFFT` vibration spectrum** + empirical p-value (no RUL claims) |
| AI-M6 v5 Lyapunov + KKT + 3GPP RF/Handover + MEC Pareto & Energy | `TESTED` / `SIMULATED` | Covers **all 8/8 REV WIC 2026 5G KPIs**: 20-seed Wilcoxon (`p < 0.001 ***`), 3GPP TR 38.901 Vietnam RF, 3GPP TS 38.331 5G DC Walk-Test, **M/G/1 5G MEC vs Edge vs ROI-Split Pareto (`-87.9%` UL)**, Rel-17 energy (`-77.9%` mW) + real `MEASURED` browser probe |
| Live WebSocket 3D Twin Sync + Headless Chrome E2E Audit | `TESTED` | Post-commit thread-safe WS push + measured sync latency (ms) + `verify_live_demo.py` + **`tests/e2e/browser_audit.py` (real Chrome/Playwright E2E)** |
| Literature Review & `#cong-nghe-5g` Dossier | `IMPLEMENTED` | 8 verified Q1/Q2/A* citations (`research/literature-review/LITERATURE_REVIEW.md`) + `docs/competition/REV_WIC_2026_5G_DEEP_DIVE.md` |
| AI-M7 Digital Twin State Fusion & Resilience Lab | `TESTED` | Live idempotency dedup, out-of-order rejection, reliability weighting, staleness flags + interactive stress lab in `/iot` |
| AI-M8 Bilingual Hybrid BM25 + Char-RRF RAG Assistant | `TESTED` | RBAC-scoped BM25Okapi + Char-NGram RRF with Vietnamese diacritic folding (`MRR=0.9375`, `Recall@3=1.0`), live DB state grounding, `.txt`/`.md` SOP upload & `100%` prompt-injection refusal |
| IoT MQTT Bridge & ESP32 Reference Firmware | `IMPLEMENTED` / `SIMULATED` | Mosquitto config + simulator (`SIMULATED`) + ESP32 Wi-Fi-to-5G-gateway firmware |
| Real 5G Cellular / Open5GS Lab Measurements | `PLANNED` | Open5GS/UERANSIM/ns-3 guides added; no real commercial 5G field metrics claimed |
| MediaMTX WebRTC Live Video Ingestion | `IMPLEMENTED` | Optional Docker Compose `streaming` profile + camera registry UI |
| PDF & CSV Report Generation | `TESTED` | Real `reportlab` PDF and UTF-8 CSV exports from persisted DB records |
| GitHub Actions CI | `IMPLEMENTED` | `.github/workflows/ci.yml` (pytest, typecheck, build) |
| Real-World User Surveys / Field Trials | `PLANNED` | Zero fabricated survey responses |
| Autonomous Machinery Control | `EXCLUDED` | Intentionally prohibited for safety |
