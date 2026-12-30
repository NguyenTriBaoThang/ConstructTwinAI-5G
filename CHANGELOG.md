# Changelog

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
