# Changelog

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
