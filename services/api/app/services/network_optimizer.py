"""
AI-M6 v2: Risk-Aware & Lyapunov Drift-Plus-Penalty Semantic Transmission Engine
================================================================================
PRIMARY RESEARCH CONTRIBUTION CANDIDATE FOR REV WIC 2026 (#cong-nghe-5g).

Theoretical Foundations (verified citations):
  - BOLA / Lyapunov Drift-Plus-Penalty: Spiteri, Urgaonkar, Sitaraman (IEEE INFOCOM 2016;
    IEEE/ACM Transactions on Networking 2020).
  - Age of Information (AoI): Kaul, Yates, Gruteser (IEEE INFOCOM 2012).
  - Semantic Construction Digital Twin: Boje et al. (Automation in Construction 2020).

REV WIC 2026 IMT-2020 Alignment (https://revwic.vn/#cong-nghe-5g):
  Simultaneously models 3 construction-site traffic classes over heterogeneous networks:
    1. eMBB (Enhanced Mobile Broadband)  : Multi-camera adaptive video / ROI crops / BIM deltas
    2. URLLC-class (Target/Experimental) : Critical safety & crane-swing alerts (redundant lane;
                                           NOT claiming commercial consumer 5G URLLC SLA)
    3. mMTC-class                        : High-density ESP32/NB-IoT environmental sensors
                                           with duty-cycle delta aggregation

NOTE: All numerical outputs produced by analytical equations or Gilbert-Elliott trace
simulations are explicitly tagged `SIMULATED`.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
import math
from typing import Any

import numpy as np


@dataclass
class NetworkState:
    bandwidth_mbps: float
    rtt_ms: float
    packet_loss_pct: float
    jitter_ms: float
    edge_load_pct: float = 35.0
    event_severity: str = "LOW"          # LOW, MEDIUM, HIGH, CRITICAL
    detection_confidence: float = 0.85
    twin_state_age_s: float = 1.2        # Instantaneous Age of Information (AoI)
    asset_importance: float = 0.7        # 0.0 - 1.0
    num_cameras: int = 4
    num_mmtc_sensors: int = 120


@dataclass
class TransmissionDecision:
    strategy: str
    video_bitrate_kbps: int
    video_fps: int
    resolution: str
    roi_cropping: bool
    metadata_priority: str
    inference_location: str              # EDGE, CLOUD, LOCAL_FALLBACK
    twin_update_hz: float
    store_and_forward: bool
    estimated_bandwidth_saving_pct: float
    critical_event_delivery_prob: float
    estimated_e2e_latency_ms: float
    estimated_detection_retention: float
    estimated_aoi_s: float
    mmtc_aggregated_kbps: float
    urllc_redundant_copies: int
    objective_score: float
    rationale: str


DEFAULT_WEIGHTS = {
    "w_safety": 0.35,
    "w_fresh": 0.20,
    "w_det": 0.20,
    "w_bw": 0.15,
    "w_lat": 0.10,
}

SEVERITY_FACTOR = {"LOW": 0.2, "MEDIUM": 0.5, "HIGH": 0.85, "CRITICAL": 1.0}

# Discrete action ladder for Lyapunov Drift-Plus-Penalty minimization
LYAPUNOV_ACTIONS: list[tuple[int, int, str, bool, str, float, int]] = [
    # (bitrate_kbps, fps, resolution, roi, meta_prio, twin_hz, urllc_copies)
    (260, 5, "640x360 (ROI)", True, "CRITICAL_FIRST", 0.5, 3),
    (520, 8, "854x480 (ROI)", True, "CRITICAL_FIRST", 1.0, 3),
    (920, 12, "960x540 (ROI)", True, "CRITICAL_FIRST", 2.0, 2),
    (1450, 15, "1280x720 (ROI)", True, "ELEVATED", 1.5, 2),
    (1800, 15, "1280x720", False, "ELEVATED", 1.2, 1),
    (2200, 20, "1280x720 (ROI)", True, "CRITICAL_FIRST", 2.0, 2),
    (2800, 24, "1920x1080", False, "ELEVATED", 2.0, 1),
    (3600, 25, "1920x1080", False, "NORMAL", 2.0, 1),
]


def _compute_metrics(
    bitrate_kbps: int,
    fps: int,
    roi: bool,
    metadata_priority: str,
    inf_loc: str,
    twin_hz: float,
    urllc_copies: int,
    state: NetworkState,
    weights: dict[str, float],
    mmtc_delta_encoding: bool = True,
) -> tuple[float, float, float, float, float, float, float]:
    """Compute analytical metrics including Age of Information (AoI) & mMTC load."""
    mmtc_raw_kbps = state.num_mmtc_sensors * 0.45  # ~450 bps raw JSON / sensor
    mmtc_kbps = mmtc_raw_kbps * (0.28 if mmtc_delta_encoding else 1.0)
    urllc_overhead_kbps = 16.0 * max(1, urllc_copies) if metadata_priority != "NORMAL" else 4.0

    req_mbps = (bitrate_kbps + mmtc_kbps + urllc_overhead_kbps) / 1000.0
    avail = max(0.05, state.bandwidth_mbps)
    congestion = max(0.0, (req_mbps / avail) - 0.85)
    loss_frac = state.packet_loss_pct / 100.0

    bw_saving_pct = max(0.0, min(98.0, (1.0 - req_mbps / (4.0 + mmtc_raw_kbps / 1000.0)) * 100.0))

    # Redundant URLLC-class packet copies yield 1 - p_eff^k delivery probability (independent approx.)
    p_eff_loss = min(0.85, loss_frac * 1.15 + min(0.45, congestion * 0.30))
    if metadata_priority == "CRITICAL_FIRST":
        crit_prob = max(0.20, min(0.9995, 1.0 - (p_eff_loss ** max(1, urllc_copies))))
    elif metadata_priority == "ELEVATED":
        crit_prob = max(0.18, min(0.998, 1.0 - (p_eff_loss ** max(1, urllc_copies)) * 1.15))
    else:
        crit_prob = max(0.15, min(0.995, 1.0 - loss_frac * 1.4 - min(0.55, congestion * 0.42)))

    inf_ms = 22.0 if inf_loc == "EDGE" else (48.0 if inf_loc == "CLOUD" else 38.0)
    queue_ms = min(1400.0, congestion * 240.0)
    e2e_ms = state.rtt_ms * 1.35 + state.jitter_ms * 1.15 + inf_ms + queue_ms

    res_quality = min(1.0, (bitrate_kbps / 2600.0) ** 0.32 * (fps / 15.0) ** 0.12)
    roi_bonus = 0.15 if roi else 0.0
    det_ret = max(0.35, min(0.99, res_quality + roi_bonus - min(0.25, congestion * 0.18)))

    # Expected Age of Information (seconds): inter-update period / 2 + transmission delay
    effective_hz = max(0.1, twin_hz * max(0.15, 1.0 - loss_frac - min(0.5, congestion * 0.35)))
    aoi_s = (0.5 / effective_hz) + (e2e_ms / 1000.0)
    freshness = max(0.05, min(1.0, 1.0 / (1.0 + max(0.0, aoi_s - 0.35))))

    bw_ratio = min(1.0, req_mbps / 4.0)
    lat_pen = min(1.0, e2e_ms / 800.0)

    obj = (
        weights["w_safety"] * crit_prob
        + weights["w_fresh"] * freshness
        + weights["w_det"] * det_ret
        - weights["w_bw"] * bw_ratio
        - weights["w_lat"] * lat_pen
    )
    return (
        round(bw_saving_pct, 2),
        round(crit_prob, 4),
        round(e2e_ms, 2),
        round(det_ret, 4),
        round(aoi_s, 3),
        round(mmtc_kbps, 2),
        round(obj, 4),
    )


def decide_transmission(
    state: NetworkState,
    strategy: str = "LYAPUNOV_SEMANTIC",
    weights: dict[str, float] | None = None,
    q_buf: float = 1.0,
    q_aoi: float = 1.2,
    q_safety: float = 1.5,
    lyapunov_v: float = 1.6,
    allow_roi: bool = True,
    allow_edge: bool = True,
    allow_sf: bool = True,
    allow_mmtc_delta: bool = True,
) -> dict[str, Any]:
    w = weights or DEFAULT_WEIGHTS
    bw = max(0.05, state.bandwidth_mbps)
    sev = SEVERITY_FACTOR.get(state.event_severity.upper(), 0.2)
    store_fwd = False
    roi = False
    meta_prio = "NORMAL"
    inf_loc = "CLOUD"
    twin_hz = 2.0
    urllc_copies = 1

    if strategy == "FIXED_BITRATE":
        br, fps, res = 4000, 30, "1920x1080"
        rationale = "Baseline fixed 1080p stream ignoring link quality, AoI, and event risk."

    elif strategy == "CONVENTIONAL_ABR":
        if bw >= 5.0:
            br, fps, res = 3200, 25, "1920x1080"
        elif bw >= 2.2:
            br, fps, res = 1800, 15, "1280x720"
        elif bw >= 0.9:
            br, fps, res = 750, 10, "854x480"
        else:
            br, fps, res = 350, 5, "640x360"
        rationale = "Bandwidth-ladder ABR without risk prioritization, AoI queue, or ROI cropping."

    elif strategy == "BANDWIDTH_ONLY":
        br = int(min(3600, max(250, bw * 720)))
        fps = 24 if bw >= 3.0 else (12 if bw >= 1.2 else 6)
        res = "1280x720" if br >= 1200 else "640x360"
        twin_hz = 1.5 if bw >= 2.0 else 0.5
        rationale = "Scales bitrate proportionally to uplink bandwidth without semantic priority."

    elif strategy == "PRIORITY_ONLY":
        meta_prio = "CRITICAL_FIRST" if sev >= 0.8 else ("ELEVATED" if sev >= 0.5 else "NORMAL")
        urllc_copies = 2 if sev >= 0.8 else 1
        if sev >= 0.8:
            br, fps, res = 2800, 20, "1280x720"
        else:
            br, fps, res = 1200, 10, "854x480"
        rationale = "Adjusts priority and stream based on event severity only."

    elif strategy == "RISK_AWARE_SEMANTIC":
        risk_score = min(1.0, 0.55 * sev + 0.25 * state.asset_importance + 0.20 * min(1.0, state.twin_state_age_s / 15.0))
        is_degraded = bw < 2.5 or state.rtt_ms > 90 or state.packet_loss_pct > 2.5
        inf_loc = "EDGE" if (allow_edge and state.edge_load_pct < 82 and (is_degraded or sev >= 0.5)) else "CLOUD"
        if risk_score >= 0.72:
            meta_prio, roi, twin_hz, urllc_copies = "CRITICAL_FIRST", allow_roi, 2.0, 2
            if bw >= 3.0:
                br, fps, res = 2200, 20, "1280x720 (ROI)" if allow_roi else "1280x720"
            elif bw >= 1.0:
                br, fps, res = 920, 12, "960x540 (ROI)" if allow_roi else "960x540"
            else:
                br, fps, res = 320, 6, "640x360 (ROI)" if allow_roi else "640x360"
                store_fwd = allow_sf
            rationale = "Rule-based high-risk mode: critical metadata + ROI crops + edge offloading."
        elif risk_score >= 0.42:
            meta_prio, roi, twin_hz = "ELEVATED", (allow_roi and is_degraded), (1.2 if not is_degraded else 0.8)
            br = int(min(1800, max(420, bw * 550)))
            fps = 15 if bw >= 2.0 else 8
            res = "1280x720" if br >= 1100 else "854x480"
            store_fwd = allow_sf and bw < 0.6
            rationale = "Rule-based moderate-risk mode: balanced semantic bitrate."
        else:
            meta_prio, roi, twin_hz = "NORMAL", allow_roi, (0.5 if is_degraded else 1.0)
            br = int(min(1100, max(220, bw * 320)))
            fps = 8 if bw >= 1.5 else 4
            res = "854x480" if br >= 650 else "640x360"
            store_fwd = allow_sf and bw < 0.4
            rationale = "Rule-based low-risk mode: aggressive background video shedding."

    else:
        # PROPOSED AI-M6 v2: LYAPUNOV_SEMANTIC (Drift-Plus-Penalty with AoI & Safety Queues)
        strategy = "LYAPUNOV_SEMANTIC"
        best_cost = float("inf")
        best_tuple = LYAPUNOV_ACTIONS[2]
        best_inf = "EDGE"
        is_abundant = bw >= 12.0 and state.rtt_ms <= 35.0 and state.packet_loss_pct <= 1.0
        for cand in LYAPUNOV_ACTIONS:
            c_br, c_fps, c_res, c_roi, c_meta, c_hz, c_copies = cand
            c_roi_eff = c_roi and allow_roi
            c_inf = "EDGE" if (allow_edge and state.edge_load_pct < 82 and (not is_abundant or sev >= 0.5)) else "CLOUD"
            bw_save, crit_p, e2e, det_r, aoi_s, _mmtc, obj = _compute_metrics(
                c_br, c_fps, c_roi_eff, c_meta, c_inf, c_hz, c_copies, state, w, allow_mmtc_delta
            )
            # Queue-weighted Lyapunov Drift-Plus-Penalty surrogate (lower is better)
            util_ratio = (c_br / 1000.0) / max(0.08, bw)
            cong_excess = max(0.0, util_ratio - 0.85)
            drift_buf = q_buf * (cong_excess * 2.4 + 0.18 * util_ratio)
            drift_aoi = q_aoi * max(0.0, aoi_s - 0.55)
            safety_target = 0.99 if sev >= 0.8 else (0.95 if sev >= 0.5 else 0.88)
            drift_safety = q_safety * (2.5 + 3.0 * sev) * max(0.0, safety_target - crit_p)
            penalty = -lyapunov_v * obj
            total_cost = drift_buf + drift_aoi + drift_safety + penalty
            if total_cost < best_cost:
                best_cost = total_cost
                best_tuple = (c_br, c_fps, c_res if c_roi_eff else c_res.replace(" (ROI)", ""), c_roi_eff, c_meta, c_hz, c_copies)
                best_inf = c_inf

        br, fps, res, roi, meta_prio, twin_hz, urllc_copies = best_tuple
        inf_loc = best_inf
        store_fwd = allow_sf and bw < 0.75
        rationale = (
            f"Lyapunov Drift-Plus-Penalty (V={lyapunov_v:.1f}, Q_buf={q_buf:.2f}, Q_aoi={q_aoi:.2f}, "
            f"Q_safety={q_safety:.2f}) minimizing congestion drift, AoI staleness & URLLC-class risk."
        )

    bw_save, crit_prob, e2e_ms, det_ret, aoi_s, mmtc_kbps, obj = _compute_metrics(
        br, fps, roi, meta_prio, inf_loc, twin_hz, urllc_copies, state, w, allow_mmtc_delta
    )
    return asdict(
        TransmissionDecision(
            strategy=strategy,
            video_bitrate_kbps=br,
            video_fps=fps,
            resolution=res,
            roi_cropping=roi,
            metadata_priority=meta_prio,
            inference_location=inf_loc,
            twin_update_hz=twin_hz,
            store_and_forward=store_fwd,
            estimated_bandwidth_saving_pct=bw_save,
            critical_event_delivery_prob=crit_prob,
            estimated_e2e_latency_ms=e2e_ms,
            estimated_detection_retention=det_ret,
            estimated_aoi_s=aoi_s,
            mmtc_aggregated_kbps=mmtc_kbps,
            urllc_redundant_copies=urllc_copies,
            objective_score=obj,
            rationale=rationale,
        )
    )


def compare_all_strategies(state: NetworkState, weights: dict[str, float] | None = None) -> list[dict[str, Any]]:
    strategies = [
        "FIXED_BITRATE",
        "CONVENTIONAL_ABR",
        "BANDWIDTH_ONLY",
        "PRIORITY_ONLY",
        "RISK_AWARE_SEMANTIC",
        "LYAPUNOV_SEMANTIC",
    ]
    return [decide_transmission(state, s, weights) for s in strategies]


def simulate_link_trace(
    n_slots: int = 120,
    seed: int = 42,
    scenario: str = "CRANE_HANDOVER_5G_4G",
    **ablation_flags: Any,
) -> dict[str, Any]:
    """
    Discrete-time stochastic wireless link simulator using a 2-state Gilbert-Elliott
    burst-loss channel with construction-site handover dips (e.g. steel-core shadowing).
    Explicitly returns `data_mode: "SIMULATED"`.
    """
    rng = np.random.default_rng(seed)
    strategies = [
        "FIXED_BITRATE",
        "CONVENTIONAL_ABR",
        "BANDWIDTH_ONLY",
        "PRIORITY_ONLY",
        "RISK_AWARE_SEMANTIC",
        "LYAPUNOV_SEMANTIC",
    ]

    # Pre-generate shared link & safety-event trace for fair paired comparison
    bw_trace: list[float] = []
    rtt_trace: list[float] = []
    loss_trace: list[float] = []
    sev_trace: list[str] = []

    bad_state = False
    for t in range(n_slots):
        # Gilbert-Elliott burst state transitions
        if not bad_state and rng.random() < 0.08:
            bad_state = True
        elif bad_state and rng.random() < 0.24:
            bad_state = False

        # Deterministic mid-trace handover / core-shadowing dip (slots 35..65 and 82..98)
        in_handover = (35 <= t <= 65) or (82 <= t <= 98)
        in_blackout = scenario == "OUTAGE_BLACKOUT" and (40 <= t <= 64)
        if in_blackout:
            bw = float(np.clip(rng.normal(0.08, 0.03), 0.02, 0.16))
            rtt = float(np.clip(rng.normal(420.0, 90.0), 220.0, 950.0))
            loss = float(np.clip(rng.normal(48.0, 14.0), 22.0, 88.0))
        elif scenario == "DEGRADED_URBAN_CANYON" or in_handover or bad_state:
            bw = float(np.clip(rng.normal(1.25 if in_handover else 2.2, 0.45), 0.35, 4.2))
            rtt = float(np.clip(rng.normal(112.0 if in_handover else 78.0, 18.0), 40.0, 220.0))
            loss = float(np.clip(rng.normal(4.0 if bad_state else 2.6, 1.1), 0.5, 11.5))
        else:
            bw = float(np.clip(rng.normal(24.0, 5.5), 8.0, 42.0))
            rtt = float(np.clip(rng.normal(21.0, 4.0), 12.0, 42.0))
            loss = float(np.clip(rng.normal(0.35, 0.18), 0.05, 1.5))

        if (42 <= t <= 58) or (86 <= t <= 94):
            sev = "CRITICAL"
        elif rng.random() < 0.22:
            sev = "HIGH"
        elif rng.random() < 0.35:
            sev = "MEDIUM"
        else:
            sev = "LOW"

        bw_trace.append(round(bw, 2))
        rtt_trace.append(round(rtt, 1))
        loss_trace.append(round(loss, 2))
        sev_trace.append(sev)

    summary: list[dict[str, Any]] = []
    slot_curves: dict[str, list[dict[str, float]]] = {}

    for strat in strategies:
        q_buf, q_aoi, q_safety = 0.6, 0.8, 1.0
        scores, bw_saves, deliveries, latencies, aois, dets, mb_total = [], [], [], [], [], [], 0.0
        events_emitted, events_delivered, events_buffered, events_dropped = 0, 0, 0, 0
        curve: list[dict[str, float]] = []

        for t in range(n_slots):
            st = NetworkState(
                bandwidth_mbps=bw_trace[t],
                rtt_ms=rtt_trace[t],
                packet_loss_pct=loss_trace[t],
                jitter_ms=max(2.0, rtt_trace[t] * 0.22),
                event_severity=sev_trace[t],
                twin_state_age_s=min(15.0, q_aoi * 1.1),
                asset_importance=0.92 if sev_trace[t] in ("HIGH", "CRITICAL") else 0.65,
            )
            dec = decide_transmission(
                st, strat,
                q_buf=q_buf, q_aoi=q_aoi, q_safety=q_safety,
                **ablation_flags,
            )
            # Store-and-forward offline buffer accounting during deep outage
            if sev_trace[t] in ("HIGH", "CRITICAL"):
                events_emitted += 1
                is_blackout_slot = bw_trace[t] < 0.75 or loss_trace[t] > 20.0
                if is_blackout_slot:
                    if dec["store_and_forward"]:
                        events_buffered += 1
                    else:
                        events_dropped += 1
                else:
                    events_delivered += 1
                    if events_buffered > 0 and bw_trace[t] >= 1.5:
                        events_delivered += events_buffered
                        events_buffered = 0

            # Update Lyapunov virtual queues
            util = (dec["video_bitrate_kbps"] / 1000.0) / max(0.08, bw_trace[t])
            q_buf = max(0.1, min(8.0, q_buf + max(-0.25, util - 0.85)))
            q_aoi = max(0.1, min(8.0, q_aoi + (dec["estimated_aoi_s"] - 0.65)))
            target_p = 0.99 if sev_trace[t] == "CRITICAL" else 0.94
            q_safety = max(0.1, min(8.0, q_safety + (target_p - dec["critical_event_delivery_prob"]) * 4.0))

            scores.append(dec["objective_score"])
            bw_saves.append(dec["estimated_bandwidth_saving_pct"])
            deliveries.append(dec["critical_event_delivery_prob"])
            latencies.append(dec["estimated_e2e_latency_ms"])
            aois.append(dec["estimated_aoi_s"])
            dets.append(dec["estimated_detection_retention"])
            mb_total += (dec["video_bitrate_kbps"] / 8000.0)  # MB per 1-second slot

            if t % 2 == 0:
                curve.append({
                    "slot": t,
                    "bw_mbps": bw_trace[t],
                    "aoi_ms": round(dec["estimated_aoi_s"] * 1000.0, 1),
                    "bitrate_kbps": dec["video_bitrate_kbps"],
                    "delivery_pct": round(dec["critical_event_delivery_prob"] * 100.0, 2),
                    "q_buf": round(q_buf, 2),
                })

        # Flush remaining buffered events at end if link recovered
        if events_buffered > 0 and bw_trace[-1] >= 1.0:
            events_delivered += events_buffered
            events_buffered = 0
        rec_rate = (events_delivered / max(1, events_emitted)) * 100.0

        summary.append({
            "strategy": strat,
            "mean_objective": round(float(np.mean(scores)), 4),
            "mean_bw_saving_pct": round(float(np.mean(bw_saves)), 2),
            "mean_critical_delivery_pct": round(float(np.mean(deliveries)) * 100.0, 2),
            "mean_e2e_latency_ms": round(float(np.mean(latencies)), 1),
            "p95_e2e_latency_ms": round(float(np.percentile(latencies, 95)), 1),
            "mean_aoi_ms": round(float(np.mean(aois)) * 1000.0, 1),
            "mean_detection_retention_pct": round(float(np.mean(dets)) * 100.0, 2),
            "total_video_mb": round(mb_total, 2),
            "event_recovery_rate_pct": round(rec_rate, 2),
            "events_dropped": events_dropped,
            "final_q_buf": round(q_buf, 2),
        })
        slot_curves[strat] = curve

    return {
        "data_mode": "SIMULATED",
        "scenario": scenario,
        "seed": seed,
        "n_slots": n_slots,
        "disclaimer": "Gilbert-Elliott burst-loss discrete-time simulation for reproducible baseline comparison; NOT commercial 5G field measurements.",
        "summary": summary,
        "curves": slot_curves,
    }


def run_ablation_study(seeds: list[int] | None = None, n_slots: int = 120) -> list[dict[str, Any]]:
    """5-way ablation of LYAPUNOV_SEMANTIC reporting mean ± std across multiple random seeds."""
    use_seeds = seeds or [42, 101, 2026, 777, 999]
    configs = [
        ("Full LYAPUNOV_SEMANTIC", dict(allow_roi=True, allow_edge=True, allow_sf=True, allow_mmtc_delta=True)),
        ("w/o ROI Cropping", dict(allow_roi=False, allow_edge=True, allow_sf=True, allow_mmtc_delta=True)),
        ("w/o Edge Offloading", dict(allow_roi=True, allow_edge=False, allow_sf=True, allow_mmtc_delta=True)),
        ("w/o Store-and-Forward", dict(allow_roi=True, allow_edge=True, allow_sf=False, allow_mmtc_delta=True)),
        ("w/o mMTC Delta Encoding", dict(allow_roi=True, allow_edge=True, allow_sf=True, allow_mmtc_delta=False)),
    ]
    rows: list[dict[str, Any]] = []
    for label, flags in configs:
        objs, bws, delivs, lats, aois = [], [], [], [], []
        for s in use_seeds:
            sim = simulate_link_trace(n_slots=n_slots, seed=s, **flags)
            rec = next(x for x in sim["summary"] if x["strategy"] == "LYAPUNOV_SEMANTIC")
            objs.append(rec["mean_objective"])
            bws.append(rec["mean_bw_saving_pct"])
            delivs.append(rec["mean_critical_delivery_pct"])
            lats.append(rec["mean_e2e_latency_ms"])
            aois.append(rec["mean_aoi_ms"])
        rows.append({
            "variant": label,
            "seeds": len(use_seeds),
            "obj_mean": round(float(np.mean(objs)), 4),
            "obj_std": round(float(np.std(objs)), 4),
            "bw_save_mean_pct": round(float(np.mean(bws)), 2),
            "delivery_mean_pct": round(float(np.mean(delivs)), 2),
            "latency_mean_ms": round(float(np.mean(lats)), 1),
            "aoi_mean_ms": round(float(np.mean(aois)), 1),
            "data_mode": "SIMULATED",
        })
    return rows


def get_imt2020_comparison_matrix() -> dict[str, Any]:
    """
    Structured technical comparison aligned directly with https://revwic.vn/#cong-nghe-5g
    covering 3GPP IMT-2020 pillars (eMBB, URLLC, mMTC) and 4G / Wi-Fi 6 / NB-IoT alternatives.
    NOTE: Industry reference target ranges only — NOT measured project results.
    """
    return {
        "reference": "https://revwic.vn/#cong-nghe-5g (3GPP IMT-2020 reference characteristics)",
        "honesty_note": "Values represent standard architectural reference ranges & qualitative trade-offs — NOT guaranteed commercial VN carrier SLAs.",
        "pillars": [
            {
                "pillar": "eMBB (Enhanced Mobile Broadband)",
                "use_case": "Multi-camera HD/ROI PPE video streams, BIM/GLB delta sync & point-cloud uploads",
                "target_kpi": "Sustained uplink tens of Mbps (adaptive 0.3–4 Mbps/cam via AI-M6)",
                "why_5g": "Higher uplink capacity & spectral efficiency across temporary open-air sites without laying fiber",
            },
            {
                "pillar": "URLLC-class (Target / Experimental)",
                "use_case": "Critical missing-PPE alarms, crane-swing exclusion breaches & vibration spikes",
                "target_kpi": "Sub-100 ms app E2E target via priority channel + redundant copies (fallback when public 5G lacks slicing)",
                "why_5g": "Lower radio latency floor than LTE; paired with AI-M6 redundancy since public 5G does not guarantee SLA",
            },
            {
                "pillar": "mMTC-class (Massive Machine-Type)",
                "use_case": "100+ ESP32/LoRa/NB-IoT curing, tilt, dust, noise & vibration sensors",
                "target_kpi": "Delta-encoded packets (~72% payload reduction), duty-cycled sleep & offline queue",
                "why_5g": "Supports dense multi-floor sensor grids alongside eMBB video via converged gateway architecture",
            },
        ],
        "technologies": [
            {"tech": "5G SA (Target/Lab)", "uplink_ref": "High (tens–100+ Mbps)", "latency_ref": "Low (10–25 ms radio)", "mobility": "High", "density": "Very High", "site_deploy": "Flexible (CPE/Private)", "energy": "Moderate", "fallback_role": "Primary"},
            {"tech": "4G LTE", "uplink_ref": "Moderate (5–25 Mbps)", "latency_ref": "Medium (40–75 ms)", "mobility": "High", "density": "Medium", "site_deploy": "Widely available VN", "energy": "Moderate", "fallback_role": "Outdoor failover"},
            {"tech": "Wi-Fi 6 (Local)", "uplink_ref": "High (short range)", "latency_ref": "Low (indoor/LoS)", "mobility": "Low (AP hops)", "density": "Medium", "site_deploy": "Requires backhaul/APs", "energy": "Low–Moderate", "fallback_role": "Site-office & ESP32 local"},
            {"tech": "NB-IoT / LoRa", "uplink_ref": "Very Low (kbps)", "latency_ref": "High (seconds)", "mobility": "Low", "density": "Very High", "site_deploy": "Deep concrete penetration", "energy": "Ultra Low (years)", "fallback_role": "mMTC-only telemetry"},
        ],
    }


def allocate_5g_slices(
    total_uplink_mbps: float,
    cameras: list[dict[str, Any]] | None = None,
    mmtc_sensor_count: int = 120,
    active_urllc_alerts: int = 2,
    urllc_copies: int = 3,
    mmtc_delta_encoding: bool = True,
) -> dict[str, Any]:
    """
    AI-M6 v3 Multi-Slice IMT-2020 Resource Allocator (Convex KKT Water-Filling):
      1. Strictly reserves URLLC-class alert channel bandwidth first (redundant copies).
      2. Reserves delta-encoded mMTC sensor telemetry bandwidth second.
      3. Solves convex weighted proportional-fairness problem across eMBB cameras:
            max  sum_i  w_i * ln(1 + r_i)
            s.t. r_min_i <= r_i <= r_max_i,  sum_i r_i <= C_embb
         via exact bisection on dual Lagrange multiplier lambda (KKT optimality).
    """
    cams = cameras or [
        {"camera_code": "CAM-CRANE-01", "zone": "Crane Swing Zone", "risk_weight": 0.95, "r_min_kbps": 320, "r_max_kbps": 3600},
        {"camera_code": "CAM-SCAF-W", "zone": "West Scaffolding", "risk_weight": 0.88, "r_min_kbps": 300, "r_max_kbps": 3200},
        {"camera_code": "CAM-FL6-01", "zone": "Level 6 Active Deck", "risk_weight": 0.72, "r_min_kbps": 240, "r_max_kbps": 2800},
        {"camera_code": "CAM-GATE-01", "zone": "South Gate Overview", "risk_weight": 0.40, "r_min_kbps": 180, "r_max_kbps": 2200},
    ]

    total_kbps = max(100.0, total_uplink_mbps * 1000.0)
    urllc_kbps = max(24.0, active_urllc_alerts * 24.0 * max(1, urllc_copies))
    mmtc_raw_kbps = mmtc_sensor_count * 0.45
    mmtc_kbps = mmtc_raw_kbps * (0.28 if mmtc_delta_encoding else 1.0)
    embb_budget = max(0.0, total_kbps - urllc_kbps - mmtc_kbps)

    sum_min = sum(float(c.get("r_min_kbps", 200)) for c in cams)
    sum_max = sum(float(c.get("r_max_kbps", 3000)) for c in cams)

    allocs_kbps: list[float] = []
    store_and_forward_triggered = False

    if embb_budget >= sum_max:
        allocs_kbps = [float(c.get("r_max_kbps", 3000)) for c in cams]
    elif embb_budget <= sum_min:
        # Link severely starved: allocate proportionally to risk_weight & activate Store-and-Forward
        store_and_forward_triggered = True
        w_sum = sum(float(c.get("risk_weight", 0.5)) for c in cams) or 1.0
        allocs_kbps = [round(embb_budget * (float(c.get("risk_weight", 0.5)) / w_sum), 1) for c in cams]
    else:
        # Exact KKT dual bisection: r_i(lam) = clip(w_i / lam - 1, r_min, r_max) in Mbps scale
        lo, hi = 1e-6, 1e3
        for _ in range(60):
            mid = 0.5 * (lo + hi)
            s = 0.0
            for c in cams:
                w = float(c.get("risk_weight", 0.5))
                rmin = float(c.get("r_min_kbps", 200)) / 1000.0
                rmax = float(c.get("r_max_kbps", 3000)) / 1000.0
                ri = min(rmax, max(rmin, (w / mid) - 1.0))
                s += ri
            if s * 1000.0 > embb_budget:
                lo = mid
            else:
                hi = mid
        lam = 0.5 * (lo + hi)
        for c in cams:
            w = float(c.get("risk_weight", 0.5))
            rmin = float(c.get("r_min_kbps", 200)) / 1000.0
            rmax = float(c.get("r_max_kbps", 3000)) / 1000.0
            ri = min(rmax, max(rmin, (w / lam) - 1.0))
            allocs_kbps.append(round(ri * 1000.0, 1))

    camera_plan = []
    for c, rate in zip(cams, allocs_kbps):
        res = "1920x1080" if rate >= 2400 else ("1280x720" if rate >= 1100 else ("960x540 (ROI)" if rate >= 500 else "640x360 (ROI)"))
        fps = 24 if rate >= 2400 else (15 if rate >= 1100 else (10 if rate >= 500 else 5))
        camera_plan.append({
            "camera_code": c["camera_code"],
            "zone": c.get("zone", ""),
            "risk_weight": float(c.get("risk_weight", 0.5)),
            "allocated_kbps": round(rate, 1),
            "resolution": res,
            "fps": fps,
            "roi_cropping": rate < 1100,
        })

    used_embb = sum(allocs_kbps)
    return {
        "data_mode": "SIMULATED_OPTIMIZATION",
        "solver": "Exact KKT Dual Bisection (Risk-Weighted Proportional Fairness)",
        "total_uplink_mbps": round(total_uplink_mbps, 2),
        "slices": {
            "urllc_reserved_kbps": round(urllc_kbps, 1),
            "mmtc_reserved_kbps": round(mmtc_kbps, 1),
            "mmtc_delta_saving_pct": round((1.0 - mmtc_kbps / max(0.1, mmtc_raw_kbps)) * 100.0, 1),
            "embb_budget_kbps": round(embb_budget, 1),
            "embb_allocated_kbps": round(used_embb, 1),
            "utilization_pct": round(((urllc_kbps + mmtc_kbps + used_embb) / total_kbps) * 100.0, 1),
        },
        "store_and_forward_active": store_and_forward_triggered,
        "cameras": camera_plan,
    }


def run_statistical_significance_study(
    n_seeds: int = 20,
    n_slots: int = 120,
    scenario: str = "CRANE_HANDOVER_5G_4G",
) -> dict[str, Any]:
    """
    Publication-grade multi-seed evaluation (n=20 paired seeds) reporting:
      - Mean, Std, 95% Student-t Confidence Interval
      - Two-sided Wilcoxon signed-rank p-value (scipy.stats.wilcoxon) vs LYAPUNOV_SEMANTIC
      - Paired Cohen's d effect size
    Explicitly labeled `data_mode: "SIMULATED"`.
    """
    from scipy import stats  # type: ignore

    seeds = [100 + i * 17 for i in range(max(6, min(n_seeds, 40)))]
    strategies = ["FIXED_BITRATE", "CONVENTIONAL_ABR", "BANDWIDTH_ONLY", "PRIORITY_ONLY", "RISK_AWARE_SEMANTIC", "LYAPUNOV_SEMANTIC"]
    per_strat: dict[str, dict[str, list[float]]] = {
        s: {"obj": [], "bw": [], "deliv": [], "aoi": [], "recov": []} for s in strategies
    }

    for sd in seeds:
        sim = simulate_link_trace(n_slots=n_slots, seed=sd, scenario=scenario)
        for row in sim["summary"]:
            st = row["strategy"]
            if st in per_strat:
                per_strat[st]["obj"].append(row["mean_objective"])
                per_strat[st]["bw"].append(row["mean_bw_saving_pct"])
                per_strat[st]["deliv"].append(row["mean_critical_delivery_pct"])
                per_strat[st]["aoi"].append(row["mean_aoi_ms"])
                per_strat[st]["recov"].append(row["event_recovery_rate_pct"])

    lyap_obj = np.array(per_strat["LYAPUNOV_SEMANTIC"]["obj"], dtype=np.float64)
    n = len(seeds)
    t_crit = float(stats.t.ppf(0.975, df=n - 1))

    rows: list[dict[str, Any]] = []
    for st in strategies:
        arr = np.array(per_strat[st]["obj"], dtype=np.float64)
        mean_v = float(np.mean(arr))
        std_v = float(np.std(arr, ddof=1))
        ci95 = t_crit * (std_v / math.sqrt(n))

        if st == "LYAPUNOV_SEMANTIC":
            p_val = None
            cohen_d = 0.0
            sig_label = "REFERENCE"
        else:
            diff = lyap_obj - arr
            if float(np.max(np.abs(diff))) < 1e-12:
                p_val = 1.0
                cohen_d = 0.0
            else:
                _wstat, p_val = stats.wilcoxon(lyap_obj, arr, alternative="two-sided")
                p_val = float(p_val)
                d_std = float(np.std(diff, ddof=1))
                cohen_d = float(np.mean(diff) / d_std) if d_std > 1e-12 else 0.0
            sig_label = "p < 0.001 (***)" if p_val < 0.001 else ("p < 0.01 (**)" if p_val < 0.01 else ("p < 0.05 (*)" if p_val < 0.05 else "n.s."))

        rows.append({
            "strategy": st,
            "n_seeds": n,
            "obj_mean": round(mean_v, 4),
            "obj_std": round(std_v, 4),
            "obj_ci95_half": round(ci95, 4),
            "bw_save_mean_pct": round(float(np.mean(per_strat[st]["bw"])), 2),
            "delivery_mean_pct": round(float(np.mean(per_strat[st]["deliv"])), 2),
            "aoi_mean_ms": round(float(np.mean(per_strat[st]["aoi"])), 1),
            "recovery_mean_pct": round(float(np.mean(per_strat[st]["recov"])), 2),
            "wilcoxon_p_vs_lyapunov": round(p_val, 6) if p_val is not None else None,
            "cohens_d_vs_lyapunov": round(cohen_d, 2),
            "significance": sig_label,
        })

    return {
        "data_mode": "SIMULATED",
        "scenario": scenario,
        "n_seeds": n,
        "n_slots": n_slots,
        "statistical_test": "Paired two-sided Wilcoxon signed-rank test + 95% Student-t CI (scipy.stats)",
        "disclaimer": "Reproducible stochastic Gilbert-Elliott simulation across paired seeds; NOT commercial 5G field measurements.",
        "results": rows,
    }
