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

## 4. Vietnam Commercial 5G Spectrum Propagation (3GPP TR 38.901 UMa + TS 38.214 + TS 38.101-1, `3GPP_SIMULATED`)

Source: [`research/results/rf_3gpp_vietnam_5g_simulated.json`](../../research/results/rf_3gpp_vietnam_5g_simulated.json) & [`services/api/app/services/rf_3gpp_38901.py`](../../services/api/app/services/rf_3gpp_38901.py)

Evaluated over exact Saigon Tech Tower 3D AABB geometry (rooftop gNB at `(2.2, 27.2, 1.8) m`, central RC shear core `CT-CORE`, 6 concrete slabs) with 3GPP TS 38.101-1 256QAM transceiver EVM floor (`-30 dB`):

| Vietnam Band (MIC 2024–2025) | Carrier | $f_c$ / BW | Mean Site SINR (1.8 m) | Core Shadow Min SINR | Mean UE UL | Degraded Zone |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **`n78` (C2 Block)** | VNPT VinaPhone | 3.75 GHz / 100 MHz | 24.41 dB | **-5.84 dB** | 17.40 Mbps | 5.6% |
| **`n78` (C3 Block)** | MobiFone | 3.85 GHz / 100 MHz | 24.18 dB | **-6.56 dB** | 17.27 Mbps | 5.6% |
| **`n41` (B1 Block)** | Viettel | 2.55 GHz / 100 MHz | 26.29 dB | +0.51 dB | 18.64 Mbps | 4.2% |
| **`n28` (B2–B2')** | Viettel Low-Band | 0.75 GHz / 10 MHz FDD | 29.91 dB | +28.51 dB | 7.96 Mbps | 0.0% |
| **LTE B3 (Baseline)** | Reference 4G | 1.80 GHz / 20 MHz FDD | 28.43 dB | +11.47 dB | 15.61 Mbps | 0.0% |

**Key Engineering Finding (`3GPP_SIMULATED`):** Mid-band C-band 5G (`n78`, 100 MHz) delivers high outdoor eMBB uplink (`~19.9 Mbps/UE` on cranes/gates) but suffers severe deep-shadow attenuation behind reinforced-concrete shear cores and multi-slab interiors (`-5.8` to `-6.6 dB`). Pairing **C-band `n78`/`n41`** outdoors with **low-band `n28`/4G fallback + AI-M6 Lyapunov semantic transmission & Store-and-Forward** eliminates safety blind spots on Vietnamese high-rise construction sites.

## 5. 3GPP TS 38.331 5G Mobility Walk-Test & Rel-17 IoT Energy Budget (All 8/8 REV WIC KPIs)

Source: [`research/results/handover_5g_walk_simulated.json`](../../research/results/handover_5g_walk_simulated.json) & [`services/api/app/services/handover_5g.py`](../../services/api/app/services/handover_5g.py)

Evaluated along an 80-step 3D mobile inspector trajectory (South Gate → West Scaffold → Deep Floor-2 Concrete Core → Level-6 Deck → Tower Crane Cab) with 3GPP TR 38.901 correlated AR(1) shadow fading (`3GPP_SIMULATED`):

| Mobility Strategy | Mean UL | Mean AoI | p95 AoI | Handovers | Ping-Pong | Outage % | Continuity |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `SINGLE_N78_ONLY` | 15.61 Mbps | 89.6 ms | 91.4 ms | 0 | 0 | **2.50%** | 97.50% |
| `NAIVE_BEST_RSRP` | 13.95 Mbps | 73.2 ms | 139.5 ms | 15 | **6** | 0.00% | 100.00% |
| `EVENT_A3_HYSTERESIS` | 15.57 Mbps | 59.6 ms | 79.6 ms | 2 | 0 | 0.00% | 100.00% |
| **`PROPOSED_5G_DC_LYAPUNOV`** | **19.83 Mbps** | **48.9 ms** | **60.2 ms** | **2** | **0** | **0.00%** | **100.00%** |

**3GPP Rel-17 IoT Energy Budget (`5000 mAh / 3.7 V`, `SIMULATED_POWER_MODEL`):**
- Always-On Radio: `505.98 mW` (`1.5 days`)
- Fixed Periodic MQTT (5s, Light Sleep): `45.56 mW` (`16.9 days`)
- **`AI_M6_DELTA_EDRX_PSM` (-72% mMTC delta + Rel-17 PSM):** **`10.09 mW`** (**`-77.9%` power saving**, **`76.4 days / 2.5 months`** battery life).

## 6. Fallback & Continuity Plan (No Single Point of Failure)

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
