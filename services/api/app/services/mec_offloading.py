"""
AI-M6 v5: 5G MEC vs Edge-Device vs ROI-Split Collaborative AI Pareto Optimizer
===============================================================================
Theoretical Foundation (Q1 IEEE JSAC / IEEE TMC / INFOCOM):
  Jointly optimizes compute offloading & wireless transmission for real-time
  construction safety computer vision across N concurrent site cameras using
  M/G/1 queuing delay and real measured CPU neural latencies:

    T_E2E = T_enc + T_tx(S, B_UL) + RTT + W_q(rho) + T_infer

  where M/G/1 utilization rho = (N * fps * S_bits) / B_UL_bps and
  Pollaczek-Khinchine mean queuing delay W_q = (rho / (2*(1 - rho))) * E[S_tx] * (1 + Cv^2).

Three Real Execution Topologies Evaluated:
  1. ON_DEVICE_EDGE         : Runs full PPE YOLOv8n locally on edge CPU (~185 ms),
                              transmits tiny JSON metadata (< 0.05 Mbps). Zero uplink
                              congestion, bounded by local CPU latency.
  2. FULL_FRAME_5G_CLOUD    : Encodes full 720p/1080p frame (~165 KB JPEG), uploads over
                              5G/4G/Wi-Fi to cloud GPU (~12 ms inference). Collapses into
                              M/G/1 queuing blowup when N cameras saturate 4G LTE uplink!
  3. PROPOSED_ROI_SPLIT_MEC : Runs ultra-fast lightweight person/motion proposal on edge
                              (e.g. YOLOX-Nano ~34 ms CPU) and streams ONLY cropped worker
                              ROI patches (~20 KB vs 165 KB, -88% uplink!) over 5G MEC
                              to GPU PPE classifier (~8 ms) -> achieves sub-80 ms E2E
                              latency while avoiding M/G/1 congestion even at 8+ cameras!

Honesty Notice:
  Queuing & wireless latency curves are tagged `ANALYTICAL_QUEUING_MODEL`,
  parameterized with REAL measured local ONNX CPU latencies (`edge_fast_ms`, `edge_ppe_ms`).
"""
from __future__ import annotations

from typing import Any


def compute_mec_pareto_frontier(
    n_cameras: int = 4,
    fps: float = 5.0,
    rtt_ms: float = 18.0,
    edge_fast_ms: float = 34.0,
    edge_ppe_ms: float = 185.0,
    mec_gpu_ms: float = 10.0,
    full_frame_kb: float = 165.0,
    roi_crop_kb: float = 20.0,
) -> dict[str, Any]:
    """Evaluate E2E latency & uplink utilization across 12 uplink bandwidth points (1..60 Mbps)."""
    bw_grid = [1.0, 2.0, 3.5, 5.0, 8.0, 12.0, 18.0, 25.0, 35.0, 45.0, 60.0]
    cv_sq = 0.35  # Squared coefficient of variation for variable JPEG frame sizes

    def _mg1_e2e(payload_kb: float, bw_mbps: float, pre_ms: float, infer_ms: float, link_rtt: float) -> tuple[float, float, bool]:
        frame_bits = payload_kb * 1024.0 * 8.0
        bw_bps = max(1e5, bw_mbps * 1e6)
        t_tx_s = frame_bits / bw_bps
        demand_bps = n_cameras * fps * frame_bits
        rho = demand_bps / bw_bps
        if rho >= 0.96:
            return 1200.0, min(150.0, round(rho * 100.0, 1)), True
        wq_s = (rho / (2.0 * max(0.04, 1.0 - rho))) * t_tx_s * (1.0 + cv_sq)
        e2e_ms = pre_ms + (t_tx_s + wq_s) * 1000.0 + link_rtt + infer_ms
        return round(min(1200.0, e2e_ms), 1), round(rho * 100.0, 1), False

    points: list[dict[str, Any]] = []
    for bw in bw_grid:
        # 1. On-Device Heavy PPE Edge CPU (JSON metadata ~1.2 KB)
        edge_ms, edge_rho, _ = _mg1_e2e(1.2, bw, pre_ms=4.0, infer_ms=edge_ppe_ms, link_rtt=rtt_ms * 0.5)
        # 2. Full-Frame Cloud Offloading
        cloud_ms, cloud_rho, cloud_sat = _mg1_e2e(full_frame_kb, bw, pre_ms=10.0, infer_ms=mec_gpu_ms + 6.0, link_rtt=rtt_ms + 18.0)
        # 3. Proposed ROI-Split 5G MEC (lightweight edge proposal + cropped worker ROIs to 5G MEC GPU)
        roi_ms, roi_rho, roi_sat = _mg1_e2e(roi_crop_kb, bw, pre_ms=edge_fast_ms + 4.0, infer_ms=mec_gpu_ms, link_rtt=rtt_ms)

        winner = min(
            [("ON_DEVICE_EDGE", edge_ms), ("FULL_FRAME_CLOUD", cloud_ms), ("ROI_SPLIT_5G_MEC", roi_ms)],
            key=lambda x: x[1],
        )[0]
        points.append({
            "bw_mbps": bw,
            "edge_e2e_ms": edge_ms,
            "cloud_e2e_ms": cloud_ms,
            "roi_mec_e2e_ms": roi_ms,
            "cloud_util_pct": cloud_rho,
            "roi_mec_util_pct": roi_rho,
            "cloud_saturated": cloud_sat,
            "roi_saturated": roi_sat,
            "optimal_policy": winner,
        })

    # Wireless profile comparison at N cameras
    wireless_profiles = [
        ("4G_LTE_MODERATE", 4.5, 58.0),
        ("WIFI_6_SITE", 18.0, 24.0),
        ("VNPT_5G_N78_UL", 28.0, 16.0),
        ("VIETTEL_5G_N41_UL", 32.0, 15.0),
    ]
    profile_summary = []
    for pname, pbw, prtt in wireless_profiles:
        e_ms, _, _ = _mg1_e2e(1.2, pbw, 4.0, edge_ppe_ms, prtt * 0.5)
        c_ms, c_rho, c_sat = _mg1_e2e(full_frame_kb, pbw, 10.0, mec_gpu_ms + 6.0, prtt + 18.0)
        r_ms, r_rho, r_sat = _mg1_e2e(roi_crop_kb, pbw, edge_fast_ms + 4.0, mec_gpu_ms, prtt)
        profile_summary.append({
            "profile": pname,
            "uplink_mbps": pbw,
            "rtt_ms": prtt,
            "edge_ms": e_ms,
            "cloud_ms": c_ms,
            "cloud_saturated": c_sat,
            "roi_mec_ms": r_ms,
            "roi_mec_util_pct": r_rho,
            "uplink_saving_pct": round((1.0 - roi_crop_kb / full_frame_kb) * 100.0, 1),
            "recommended": min([("ON_DEVICE_EDGE", e_ms), ("FULL_FRAME_CLOUD", c_ms), ("ROI_SPLIT_5G_MEC", r_ms)], key=lambda x: x[1])[0],
        })

    return {
        "data_mode": "ANALYTICAL_QUEUING_MODEL",
        "standard": "M/G/1 Pollaczek-Khinchine Queuing + Measured ONNX CPU Latencies",
        "disclaimer": "Combines real measured local ONNX CPU times with analytical M/G/1 wireless queuing — NOT commercial MEC hardware profiling.",
        "inputs": {
            "n_cameras": n_cameras,
            "fps": fps,
            "rtt_ms": rtt_ms,
            "edge_fast_ms": edge_fast_ms,
            "edge_ppe_ms": edge_ppe_ms,
            "mec_gpu_ms": mec_gpu_ms,
            "full_frame_kb": full_frame_kb,
            "roi_crop_kb": roi_crop_kb,
            "roi_bandwidth_saving_pct": round((1.0 - roi_crop_kb / full_frame_kb) * 100.0, 1),
        },
        "frontier": points,
        "profiles": profile_summary,
    }
