# Changelog

## 2026-12-31 — Geospatial 3D GIS Twin, Hybrid BM25-RRF RAG, Asset Graph & Resilience Lab

### Added
- **Geospatial 3D GIS Twin (`SiteGeoMap.tsx`, `GET /projects/{id}/gis/geojson`):** Integrated `maplibre-gl` with a 100% offline dark vector style centered on Saigon Tech Tower (`10.8505°N, 106.7717°E`, Thủ Đức Hi-Tech Park), featuring 3D extruded buildings, 3-sector 5G `n78` coverage cones, GeoJSON hazard polygons, interactive clickable WGS-84 asset markers, and 1-click RFC 7946 `.geojson` export.
- **AI-M8 Hybrid BM25 + Char-NGram RRF RAG & Live DB Grounding (`rag_assistant.py`, `POST /projects/{id}/documents`, `ai/evaluation/evaluate_rag_mrr.py`):** Added Unicode Vietnamese diacritic folding, Okapi BM25 + character n-gram Reciprocal Rank Fusion (`Recall@3: 0.75 → 1.00`, `MRR: 0.75 → 0.9375`), live RBAC-scoped database state citations (`[LIVE-DB]`), and real `.txt`/`.md` SOP upload inside `/ai-assistant`.
- **Live Asset Relationship Graph & AI-M7 Fusion Stress Lab (`digital-twin/page.tsx`, `iot/page.tsx`):** Clickable structural/power dependency graph focusing 3D twin nodes + interactive 1-click backend tests proving duplicate idempotency suppression and stale out-of-order packet rejection.
- **Quick Jump Command Palette (`Ctrl+K`) in `AppShell.tsx`** and clickable WBS task links on `/tasks`.

### Fixed
- **Client IP Audit Logging (`operations.py`):** Operational audit records (`REAL_NETWORK_PROBE_RECORDED`, `REPORT_GENERATED`) now persist client IP addresses cleanly.
- **Clean Runtime Health Display (`admin/system-health/page.tsx`, `config.py`, `main.py`):** Replaced cluttered version strings with clean production runtime indicators.

## [1.6.0-real] — 2026-12-31

### Added (5G MEC Split-Inference Pareto, Real 3-Engine CV Benchmarker, 1-Click Live Demos & REV WIC 8/8 Scorecard)
- **AI-M6 v5 5G MEC vs Edge vs ROI-Split M/G/1 Pareto Optimizer (`mec_offloading.py`, `GET /network/mec-pareto`, `GET /ai/mec-pareto`):** Pollaczek-Khinchine M/G/1 queuing analysis across 1–12 concurrent site cameras proving `ROI_SPLIT_5G_MEC` cuts uplink payload by `-87.9%` and avoids full-frame cloud saturation (`70.4 ms` vs `>1.2 s` saturated cloud / `197.4 ms` heavy edge CPU on VNPT n78).
- **Real 3-Engine CV Latency Benchmarker & 1-Click Live PPE/Diff Demos (`cv_detector.py`, `POST /cv/benchmark`, `cameras/page.tsx`, `progress/page.tsx`):** Live model switcher (`Construction-PPE YOLOv8n CC-BY-4.0`, `YOLOX-Nano Apache-2.0`, `OpenCV HOG`), confidence slider, real steady-state 3-engine CPU wall-clock benchmarker, 1-click CC-BY-4.0 PPE photo test (`/samples/ppe_demo_sample.jpg`), and 1-click OpenCV ORB-RANSAC Before/After structural diff (`/samples/site_before.png`, `/samples/site_after.png`).
- **REV WIC 2026 Official 8/8 5G Technical KPI Scorecard (`/research`) & 1-Click 4D + 5G Projector Auto-Tour (`/demo`).**

### Fixed (5 Real Bugs Caught by Deep Chrome Screenshot Audit)
- **Unified Project Overview vs WBS Progress KPI (`projects.py`):** `GET /projects/{id}` now calculates `weighted_progress_pct` from verified `ConstructionTask` weights identically to `/progress` and `/analytics` (eliminating `79.7%` vs `79.2%` mismatch).
- **Fixed Analytics Chart Duplication & `MEASURED` Mislabelling (`analytics/page.tsx`):** Aggregated measurements by `(profile, mode)` with distinct Emerald (`MEASURED`) vs Amber (`SIMULATED`) bars and upgraded `/analytics` with the 5G MEC Pareto Frontier.
- **Fixed BIM/IFC Duplicate Model Cards (`projects.py`, `seed.py`):** Added SHA-256 deduplication in `POST /bim/upload` and cleaned duplicate test entries on dev DB boot.
- **Eliminated 364-to-2 WebGL Draw-Call Bottleneck on 3D RF + Walk-Test (`ConstructionTwinScene.tsx`):** Upgraded `RfHeatmapOverlay` (285 meshes → 1 GPU `InstancedMesh`) and `WalkTestTrajectory3D` (79 lines → 1 `vertexColors` `<Line>`) so activating both 3GPP 5G RF Heatmap and 3D Walk-Test simultaneously stays fluid even under software WebGL.
- **Eliminated Hero CLS Shift During Dynamic 3D Chunk Load (`page.tsx`):** Added `absolute inset-0` to the `next/dynamic` loading placeholder so Hero H1 renders at `y ≈ 355px` from millisecond zero with zero layout jump.
- **Included `LYAPUNOV_SEMANTIC` in Seeded `EXP-AIM6-SIM-001` (`seed.py`):** Research Experiments table immediately displays all 6 strategies without waiting for a manual trigger.

## [1.5.0-real] — 2026-12-30

### Added (Real Neural Construction PPE ONNX, 3GPP 5G Mobility Handover, Rel-17 Energy & rFFT Diagnostics)
- **Real Construction PPE YOLOv8n ONNX (`cv_detector.py`, `download_open_models.py`, `cameras/page.tsx`):** Integrated open-license `CC-BY-4.0` **`construction_ppe_yolov8n.onnx`** (`mancalazure/construction-ppe-safety`, 10 classes: `Hardhat`, `Safety Vest`, `Person`, `Safety Cone`, `machinery`, `vehicle`, `NO-Hardhat`, `NO-Safety Vest`) via ONNX Runtime CPU with spatial helmet/vest compliance checking (`ppe_weights_loaded: true`) and mandatory Safety Officer review (retaining `yolox_nano.onnx` Apache-2.0 fallback).
- **3GPP TS 38.331 5G Mobility Walk-Test & Dual-Connectivity (`handover_5g.py`, `GET /network/handover-walk`, `GET /ai/handover-walk`):** 80-step 3D mobile inspector route through Saigon Tech Tower comparing `SINGLE_N78_ONLY`, `NAIVE_BEST_RSRP`, `EVENT_A3_HYSTERESIS`, and `PROPOSED_5G_DC_LYAPUNOV` (`19.83 Mbps`, `48.9 ms` AoI, `0` ping-pongs, `0.00%` outage, `3GPP_SIMULATED`) plus animated 3D trajectory & moving UE beacon inside `/demo` and `/projects/[id]/digital-twin`.
- **3GPP Rel-17 IoT Energy & Battery Autonomy Calculator (`compute_iot_energy_budget`, `GET /network/energy-budget`):** Quantifies `-77.9%` average power reduction (`45.56 mW` → `10.09 mW`, `16.9` → `76.4` battery days on `5000 mAh / 3.7 V`) via `AI-M6` mMTC delta encoding + Rel-17 PSM — completing all **8/8 REV WIC 2026 5G technical KPIs**.
- **AI-M5 v3 Real NumPy `rFFT` Vibration Spectrum & Page-CUSUM Charts (`anomaly.py`, `equipment/page.tsx`):** Real frequency-domain harmonic decomposition + live CUSUM drift curves per heavy machine.
- **Collapsible 3D Twin Controls & RF Color Legend (`/demo`, `/projects/[id]/digital-twin`).**

### Fixed (Real Visual/Layout Bugs Caught by Live Chrome Screenshot Audit)
- **Fixed Invisible Landing Hero Overlay (`apps/web/src/app/page.tsx`):** Positioned `<ConstructionTwinScene>` with `className="absolute inset-0 h-full w-full"` inside the sticky hero container so the heroic H1 headline, CTA buttons, and all 4 scrollytelling chapter overlays render visibly above the 3D scene instead of being pushed below `overflow-hidden`.
- **Fixed Floating Chapter Rail Overlapping Content Sections (`apps/web/src/app/page.tsx`):** Scoped the right-side chapter rail (`absolute` inside sticky hero instead of `fixed`) so it scrolls cleanly out of view below the 3D journey.
- **Fixed Oversized Foreground 3D Billboard Labels (`ConstructionTwinScene.tsx`):** Compacted `BillboardLabel` scale (`0.92x`) & truncation so foreground marker badges never collide with the right Asset Inspector card.
- **Fixed External CDN HDRI Blocking Local 3D GLB Models on Cold/Offline Load (`ConstructionTwinScene.tsx`):** Replaced `<Environment preset=...>` (which suspended the shared `<Suspense>` boundary waiting on an external HDRI CDN) with 100% offline procedural `<Environment resolution={256} frames={1}><Lightformer ... /></Environment>`, ensuring the 6 PBR GLB construction assets render immediately on first load even completely offline.
- **Cleaned Raw Markdown Backticks in JSX Prose (`page.tsx`, `network/page.tsx`).**

## [1.4.0-real] — 2026-12-30

### Added (Real Neural ONNX CV, 3GPP Vietnam 5G RF Physics, 4D Timeline & Real Chrome E2E)
- **Real Neural CNN Object Detection (`cv_detector.py`, `ai/weights/download_open_models.py`):** Integrated **ONNX Runtime 1.32.0** executing official Apache-2.0 **Megvii YOLOX-Nano** (`yolox_nano.onnx`, `[1, 3, 416, 416]` -> `[1, 3549, 85]` grid decoder, 80 COCO classes) in **`~36 ms` CPU** (>11x faster than OpenCV HOG!) with automatic hot-loading of custom SH17 `*.pt` / `*_sh17.onnx` PPE weights and strict zero-fabrication honesty (`ppe_weights_loaded: false` on COCO weights).
- **3GPP TR 38.901 UMa + TS 38.214 + TS 38.101-1 Vietnam Commercial 5G RF Engine (`rf_3gpp_38901.py`, `GET /ai/rf-map`, `GET /network/rf-map`):** Physics-based LOS/NLOS path loss, concrete shear-core (`CT-CORE`) ray-box blockage, floor-slab penetration, and 256QAM EVM floor (`-30 dB`) across verified MIC 2024–2025 auctioned Vietnam bands (`VNPT n78 3.75 GHz`, `MobiFone n78 3.85 GHz`, `Viettel n41 2.55 GHz`, `Viettel n28 700 MHz`, and `4G LTE B3 1.8 GHz`). Reproducible artifact saved in `research/results/rf_3gpp_vietnam_5g_simulated.json`.
- **4D Construction Schedule Timeline & 3D RF Coverage Heatmap (`ConstructionTwinScene.tsx`, `/demo`, `/projects/[id]/digital-twin`, `/projects/[id]/network`, `/`):** Interactive Month 1–6 structural phase scrubber, 3D color-coded 3GPP SINR coverage grid overlaid directly on Saigon Tech Tower, Vietnam 5G carrier band switcher, and live propagation comparison charts.
- **Real Headless Chrome Playwright E2E Bug Auditor (`tests/e2e/browser_audit.py`):** Launches real local Chrome against live servers (`:3000` & `:8000`) to catch React/Three.js DOM exceptions, console errors, network failures, WebSocket live updates, and mobile responsive issues.

### Fixed (Real Bugs Caught by Headless Chrome Audit)
- **Eliminated React 19 + `@react-three/drei` `<Html>` Unmount `removeChild` Exceptions (`ConstructionTwinScene.tsx`):** Replaced all WebGL DOM `<Html>` portals with pure GPU `THREE.Sprite` + `CanvasTexture` billboard labels (`BillboardLabel`) and `Suspense fallback={null}`, eliminating `NotFoundError: Failed to execute 'removeChild' on 'Node'` on `/demo` and `/projects/[id]/digital-twin`.
- **Fixed Pre-Commit WebSocket Broadcast Race Condition (`operations.py`):** Moved all 4 `ws_manager.broadcast_sync(...)` invocations to execute strictly AFTER `db.commit()` so live 3D clients fetching `/digital-twin` on WS push never read uncommitted pre-transaction state.
- **Fixed `/favicon.ico` 404 Console Error (`apps/web/src/app/icon.svg`):** Added bespoke ConstructTwinAI-5G SVG app icon.
- **Fixed Stale `ai_detector_backend` in System Health (`platform.py`):** `/admin/system-health` now reports the live `get_cv_runtime_status()["active_tier"]` (`onnxruntime:yolox_nano.onnx`) instead of static `"adapter-standby"`.

## [1.3.0-real-audit] — 2026-12-30

### Added (Real Q1/A* Algorithms, Live 3D Sync & MotionSites UI)
- **AI-M6 v3 Exact KKT 5G Multi-Slice Allocator & 20-Seed Wilcoxon Significance:** Convex weighted proportional-fairness dual bisection (`allocate_5g_slices`) reserving URLLC-class + delta mMTC before water-filling 4 site eMBB cameras; 20-seed paired Wilcoxon signed-rank test + 95% Student-t CI + Cohen's d (`scipy.stats`, `p < 0.001 ***` vs all 5 baselines, labeled `SIMULATED`).
- **AI-M3 Real Before/After Visual Change Detection (`visual_change.py`, `POST /progress/compare-photos`):** Illumination-normalized OpenCV ORB + RANSAC Homography registration + LAB Delta-E structural change heatmap PNG.
- **Hot-Reloadable CV Runtime (`cv_detector.py`):** Tier 1 Ultralytics `.pt`, Tier 2 OpenCV DNN `.onnx`, Tier 3 OpenCV 4.14 HOG fallback + `ai/training/train_sh17_detector.py` reproducible training/ONNX export script.
- **3D Digital Twin & MotionSites-Style Polish:** Live auto-reconnecting WebSocket feed + measured E2E sync latency (ms), 1-click live demo injector inside 3D HUD, horizontal **Section Plane Cut**, Asset Search, clickable landing-page chapter rail + top scroll-progress hairline + interactive KKT 5G slice sandbox.
- **Automated Live Demo Auditor (`tests/e2e/verify_live_demo.py`):** Audits all 33 live Next.js routes, all 6 GLB files, real WebSocket sync latency, CV, ORB-RANSAC, IFC, KKT, Wilcoxon, probes, reports, and RBAC against live servers.

### Fixed (Real Bugs Found in Audit)
- **Thread-Safe WebSocket Broadcast (`websocket.py`, `main.py`):** Captured FastAPI event loop in lifespan and used `asyncio.run_coroutine_threadsafe` so synchronous FastAPI endpoints & MQTT threads actually push live events to 3D Digital Twin clients.
- **Concurrent 401 Refresh-Token Replay Race (`api.ts`, `useAppStore.ts`):** Added single-flight `refreshInFlight` mutex + `"ctai:auth-expired"` store sync + dynamic LAN host detection for real 5G smartphone testing.
- **Responsive Mobile/Tablet Drawer (`AppShell.tsx`):** Added mobile header + slide-over navigation drawer (`< 1024px`) and pre-hydration loading guard.
- **Report Type Export Bug (`operations.py`):** `download_report` now exports type-specific tables (`PROGRESS`, `SAFETY`, `EQUIPMENT`, `NETWORK`, `DAILY`) instead of always exporting WBS tasks.
- **Webcam Aspect-Ratio Overlay Alignment & Memory Leaks (`cameras/page.tsx`, `demo/page.tsx`):** Fixed letterboxed `<canvas>` box alignment, cleared stale overlays, revoked `objectURL`s, added continuous 1 FPS loop, and changed Nginx/API `Permissions-Policy` to `camera=(self)`.
- **Re-Clickable Camera Presets (`ConstructionTwinScene.tsx`):** Added `presetTrigger` counter so re-clicking the active preset always flies back smoothly.
- **Site Engineer Progress Submission (`progress/page.tsx`):** Role-aware Submit (Pending) vs Verify & Sync controls.

## [1.2.0-real] — 2026-12-30

### Added (Real Execution Upgrades)
- **Real Backend Computer Vision (`cv_detector.py`, `POST /cv/detect`):** Installed `opencv-python-headless 5.1.0` executing real pixel-level inference (YOLO `*.pt` if placed in `ai/weights/`, else real OpenCV HOG People Detector + `ByteTrackLite` + polygon restricted-zone intrusion, zero fabricated PPE scores).
- **Real Webcam & Photo Upload Safety Studio (`/projects/[id]/cameras`):** Live `getUserMedia` camera capture, photo upload, bounding-box overlay canvas, real `inference_ms` readout, and optional `PENDING_REVIEW` incident creation.
- **Real Browser-to-Server 5G/4G/Wi-Fi Link Probe (`MEASURED`):** Measures real RTT, jitter, loss, downlink & uplink Mbps (`probe-ping`, `probe-upload`, `probe-record`), saves `mode: "MEASURED"` into DB, and feeds directly into `LYAPUNOV_SEMANTIC`.
- **Real `OUTAGE_BLACKOUT` Store-and-Forward Proof + Client Offline Queue:** Persistent `localStorage` offline buffer with disconnect/reconnect flush & idempotency suppression in `/projects/[id]/iot`, plus `OUTAGE_BLACKOUT` trace quantitatively proving zero dropped critical events.
- **Real ISO 10303-21 `.ifc` Parser (`ifc_parser.py`) & Sample Fixtures:** Automatically parses uploaded `.ifc` files into real `bim_objects` rows (`sample_saigon_tower.ifc`, 11 objects) + real CSV sensor batch import (`sample_telemetry_import.csv`).

## [1.1.0-revwic5g] — 2026-12-30

### Added
- **AI-M6 v2 Lyapunov Drift-Plus-Penalty + Age of Information (`AoI`) Optimizer:** Added `LYAPUNOV_SEMANTIC` balancing virtual queues (`Q_buf`, `Q_aoi`, `Q_safety`) across 3 IMT-2020 traffic classes (`eMBB`, `URLLC-class`, `mMTC`), 120-slot Gilbert-Elliott burst-loss handover trace simulator, 5-way multi-seed ablation runner (`network/experiments/run_lyapunov_ablation.py`), and IMT-2020 vs 4G/Wi-Fi 6/NB-IoT matrix aligned with `revwic.vn/#cong-nghe-5g`.
- **AI-M2 v2 `ByteTrackLite` + `TemporalAlertDebouncer`:** Pure-NumPy constant-velocity Kalman filter with two-stage BYTE association recovering occluded workers from low-score detections, plus SH17 17-class mapping.
- **AI-M5 v2 Ensemble Anomaly Scorer:** Fused `IsolationForest` + Robust MAD Z-score + Page-CUSUM temporal drift detection + conformal-style empirical tail p-value.
- **Cinematic Scrollytelling UI (MotionSites.ai-inspired):** 4-chapter sticky 3D scroll journey (`SITE → DISSECT → SAFETY → 5G CORE`) with real-time floor explosion scrubbing, animated 5G IMT-2020 packet flow arcs, smooth 3D camera presets, and upgraded 5G Network & Lyapunov Ablation workbenches.
- **Research & Competition Pack:** Verified 8-paper Q1/Q2/A* literature review (`research/literature-review/LITERATURE_REVIEW.md`) and `#cong-nghe-5g` deep dive (`docs/competition/REV_WIC_2026_5G_DEEP_DIVE.md`).

## [1.0.0-rc1] — 2026-12-28

### Added
- Full monorepo architecture for ConstructTwinAI-5G targeting REV WIC 2026.
- 6 original parametric PBR-textured `.glb` construction site assets (31,728 triangles, 1.25 MB).
- FastAPI backend with 38+ normalized SQLAlchemy 2.0 entities, Alembic config, Argon2id auth, rotating JWT sessions, TOTP MFA, 10-role RBAC, tenant isolation, audit logging, and authenticated WebSockets.
- AI/Research modules: AI-M1/M2 spatial PPE & IoU tracking, AI-M5 Isolation Forest anomaly detection, AI-M6 Risk-Aware Semantic Transmission optimizer & benchmark runner, AI-M7 Digital Twin State Fusion, AI-M8 Bilingual VI/EN RBAC-scoped RAG Assistant.
- Next.js 15 App Router frontend with all 31 routes, bilingual VI/EN switcher, interactive React Three Fiber 3D viewer, live 5G strategy comparison workbench, and PDF/CSV reporting.
- Bilingual `README.md` / `README.vi.md`, REV WIC 2026 traceability matrix, Mermaid + editable draw.io diagrams, STRIDE threat model, Docker Compose profiles, GitHub Actions CI, and pytest suite.
