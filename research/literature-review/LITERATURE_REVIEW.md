# Literature Review & Research Positioning (Verified Citations)

> **Integrity Statement:** Every paper listed below has been verified for exact authors, venue, year, and arXiv/DOI identifier. No fabricated papers, metrics, or unverified claims appear in this survey.

## Verified Core References (Q1/Q2 Journals & A/A* Conferences)

| # | Citation | Venue | Core Method / Concept | How ConstructTwinAI-5G Builds Upon It |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Boje, C., Guerriero, A., Kubicki, S., & Rezgui, Y. (2020).** *Towards a semantic Construction Digital Twin: Directions for future research.* | *Automation in Construction* (Q1), 114, 103179 | Semantic Construction Digital Twin (CDT) roadmap connecting BIM, dynamic sensors, and AI | Motivates our canonical `CT-*` asset graph, `asset_events` log, and semantic fusion (`AI-M7`) |
| 2 | **Sacks, R., Brilakis, I., Pikas, E., Xie, H., & Girolami, M. (2020).** *Construction with digital twin information systems.* | *Data-Centric Engineering*, 1, e14 | Closed-loop as-planned vs. as-built Construction Digital Twin workflows | Drives our verified component-weighted progress (`AI-M3`) and human-verified safety review loop |
| 3 | **Kaul, S., Yates, R., & Gruteser, M. (2012).** *Real-time status: How often should one update?* | IEEE INFOCOM 2012 (A*) | Formalized **Age of Information (AoI)** showing excess update rates hurt freshness via queueing | Embedded directly as the virtual freshness queue `Q_aoi` & `estimated_aoi_s` metric in `AI-M6 v2` |
| 4 | **Spiteri, K., Urgaonkar, R., & Sitaraman, R. K. (2016/2020).** *BOLA: Near-Optimal Bitrate Adaptation for Online Videos.* | IEEE INFOCOM 2016 (A*); *IEEE/ACM ToN* 2020 | **Lyapunov Drift-Plus-Penalty** ABR without fragile throughput prediction | Extended in `LYAPUNOV_SEMANTIC` with multi-queue stability (`Q_buf`, `Q_aoi`, `Q_safety`) + ROI & URLLC-class redundancy |
| 5 | **Zhang, Y., Sun, P., Jiang, Y., et al. (2022).** *ByteTrack: Multi-Object Tracking by Associating Every Detection Box.* | ECCV 2022 (A*); arXiv:2110.06864 | Two-stage BYTE association retaining low-score boxes to preserve occluded tracks | Implemented in `ByteTrackLite` (`ai/inference/safety_ppe_pipeline.py`) with pure-NumPy Kalman motion model |
| 6 | **Zhao, Y., Lv, W., Xu, S., et al. (2024).** *DETRs Beat YOLOs on Real-time Object Detection (RT-DETR).* | CVPR 2024 (A*); arXiv:2304.08069 | NMS-free transformer real-time object detector with flexible decoder scaling | Documented candidate detector alongside YOLO11s for cluttered construction backgrounds (`AI-M1`) |
| 7 | **Ahmad, H. M., & Rahimi, A. (2024).** *SH17: A Dataset for Human Safety and Personal Protective Equipment Detection in Manufacturing Industry.* | arXiv:2407.04590 | 8,099 images / 75,994 instances across 17 industrial PPE classes | Exact 17-class label map integrated in `safety_ppe_pipeline.py` (site-split validation planned) |
| 8 | **Liu, F. T., Ting, K. M., & Zhou, Z.-H. (2008).** *Isolation Forest.* | IEEE ICDM 2008 (A*); DOI:10.1109/ICDM.2008.17 | Linear-time anomaly isolation via random partition trees | Upgraded in `AI-M5 v2` (`services/api/app/services/anomaly.py`) with Page-CUSUM drift + robust MAD + empirical tail p-value |

## Identified Research Gap & Proposed Contribution

1. **Gap 1 — Isolated Bitrate vs. Risk/AoI:** Conventional ABR (and BOLA alone) optimizes video buffer playback smoothness without accounting for **construction hazard severity**, **worker PPE ROI retention**, or **Digital Twin state Age of Information (AoI)**.
2. **Gap 2 — Fragmented IMT-2020 Traffic Classes:** Site deployments concurrently carry **eMBB** video, **URLLC-class** critical alarms, and **mMTC** dense curing/vibration sensors — rarely modeled jointly under handover/shadowing bursts.
3. **Gap 3 — Safety-by-Design & Reproducibility:** Many prototype papers report single-seed accuracy claims without occlusion-safe tracking, human-in-the-loop review, or clear separation between simulated and real-network metrics.

**ConstructTwinAI-5G Position:** An open, reproducible, multi-objective **Lyapunov Drift-Plus-Penalty + AoI Semantic Transmission** testbed embedded inside a realistic, RBAC-secured 3D Construction Digital Twin. All current benchmark results are honestly marked `SIMULATED` pending real field validation.
