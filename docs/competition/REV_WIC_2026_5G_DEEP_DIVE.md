# REV WIC 2026 — Deep Dive: `#cong-nghe-5g` Technical Dossier

Official reference: [https://revwic.vn/#cong-nghe-5g](https://revwic.vn/#cong-nghe-5g)

## 1. Alignment with the 3 IMT-2020 Pillars

| IMT-2020 Pillar | Role inside ConstructTwinAI-5G | Traffic Payload | Key Optimization | Honest Status |
| :--- | :--- | :--- | :--- | :--- |
| **eMBB** | Multi-camera PPE video streams, BIM/GLB delta sync, 3D change snapshots | 0.26–4.0 Mbps/cam (adaptive) | `AI-M6 v2` ROI cropping + bitrate/FPS scaling | `SIMULATED` |
| **URLLC-class*** | Critical missing-PPE alarms, crane-swing exclusion breaches, vibration spikes | Small JSON events (bytes) + priority lane | `CRITICAL_FIRST` routing + redundant packet copies (k=2..3) | `EXPERIMENTAL / SIMULATED` *(no commercial SLA claimed)* |
| **mMTC** | 100+ ESP32 / LoRa / NB-IoT curing, tilt, dust, current, vibration nodes | ~450 bps raw → ~126 bps delta | Delta encoding (~72% payload reduction) + offline buffering | `SIMULATED` |

## 2. Why 5G over 4G LTE / Wi-Fi 6 / NB-IoT?

- **vs. Fiber / Wired Ethernet:** Construction sites reconfigure floors, cranes, and fences weekly; cabling is expensive and hazardous.
- **vs. 4G LTE:** Limited uplink density & higher radio latency floor during multi-camera bursts; ConstructTwinAI-5G uses **4G LTE as automatic outdoor failover**.
- **vs. Wi-Fi 6:** Great for fixed site-office backhaul and local ESP32 gateway hops, poor macro mobility across changing steel-core floors; used as **local access layer** feeding the 5G CPE gateway.
- **vs. NB-IoT / LoRa:** Excellent ultra-low-power mMTC penetration, cannot carry eMBB video or sub-second alerts; ideal **secondary telemetry lane** for curing/environmental nodes.

## 3. Reproducible Benchmark Summary (`SIMULATED`, 120-Slot Crane Handover Trace, seed=42)

Source: [`research/results/aim6_v2_lyapunov_summary_simulated.csv`](../../research/results/aim6_v2_lyapunov_summary_simulated.csv)

| Strategy | Mean Objective | BW Save % | Critical Delivery % | Mean Latency | Mean AoI |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `FIXED_BITRATE` | 0.3773 | 0.9% | 70.75% | 429.8 ms | 812.2 ms |
| `BANDWIDTH_ONLY` | 0.5536 | 42.8% | 97.60% | 153.9 ms | 802.2 ms |
| `PRIORITY_ONLY` | 0.5549 | 55.1% | 93.43% | 265.0 ms | 576.3 ms |
| `CONVENTIONAL_ABR` | 0.5982 | 51.2% | 97.60% | 154.0 ms | 408.3 ms |
| `RISK_AWARE_SEMANTIC` (v1) | 0.6088 | 71.8% | 98.55% | 134.6 ms | 653.6 ms |
| **`LYAPUNOV_SEMANTIC` (v2)** | **0.6525** | **76.8%** | **99.89%** | **135.8 ms** | **410.3 ms** |

### 5-Way Ablation Findings (5 Seeds Mean ± Std, `SIMULATED`)

Source: [`research/results/aim6_v2_ablation_simulated.csv`](../../research/results/aim6_v2_ablation_simulated.csv)

- **Full `LYAPUNOV_SEMANTIC`:** `0.6500 ± 0.0014` (`77.1%` BW save, `99.87%` delivery, `425.3 ms` AoI)
- **w/o ROI Cropping:** `0.6242 ± 0.0015` (BW save drops to **`61.6%`**, proving **+15.5 pp** contribution from ROI cropping)
- **w/o Edge Offloading:** `0.6454 ± 0.0015` (AoI worsens to `445.0 ms`)
- **w/o mMTC Delta Encoding:** `0.6477 ± 0.0015` (BW save drops to `76.2%`)
- **w/o Store-and-Forward:** `0.6500 ± 0.0014` — *honest limitation:* this handover scenario remained above the `0.75 Mbps` blackout cutoff; a dedicated outage-blackout test suite is planned.

## 4. Fallback & Continuity Plan (No Single Point of Failure)

1. Primary: 5G CPE/Router uplink (when available)
2. Failover 1: 4G LTE outdoor modem
3. Failover 2: Site-office Wi-Fi 6 / wired backhaul
4. Complete Outage: Edge **store-and-forward queue** with sequence numbers & idempotency keys (`AI-M7`), Digital Twin UI explicitly marks assets **`STALE`** after `120 s` without fresh observation.

## 5. Grand Finale 5-Minute Live Demo Script (Targeting 35/100 PoC Criteria)

1. **0:00–1:00:** Scroll the landing page (`/`) — live 3D tower floor dissection (`CT-FL1`..`CT-FL6`) + animated 5G IMT-2020 packet arcs.
2. **1:00–2:00:** Open `/demo` — jump between `Tower Crane`, `Excavator`, `West Scaffold`, `5G CPE Mast` camera presets; show floor isolation, distance measure & safety zones.
3. **2:00–3:00:** Sign in as `Project Manager` → `/projects/[id]/iot` → click **Trigger Spike (SIM)** → show real-time Digital Twin fusion + `IsolationForest + CUSUM` ensemble anomaly score!
4. **3:00–4:00:** Open `/projects/[id]/network` → run **120-Slot Handover Trace** comparing `FIXED_BITRATE` vs `LYAPUNOV_SEMANTIC` (live AoI & Delivery curves!) + IMT-2020 matrix.
5. **4:00–5:00:** Switch to `Observer` → verify mutation API returns `403`, then trigger RAG prompt-injection guard (`"shutdown crane"`) and export a real PDF report!
