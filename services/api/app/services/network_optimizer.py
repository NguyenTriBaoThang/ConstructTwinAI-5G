"""
AI-M6: Risk-Aware & Network-Aware Semantic Transmission Optimizer
================================================================
PRIMARY RESEARCH CONTRIBUTION CANDIDATE FOR REV WIC 2026.

Explicit optimization objective:
    Score(action) = w_safety * critical_delivery
                  + w_fresh  * twin_freshness
                  + w_det    * detection_quality
                  - w_bw     * bandwidth_ratio
                  - w_lat    * latency_penalty

Default weights (configurable):
    w_safety = 0.35, w_fresh = 0.20, w_det = 0.20, w_bw = 0.15, w_lat = 0.10

Strategies implemented for reproducible baseline comparison:
  1. FIXED_BITRATE         : Constant 4000 kbps @ 30 FPS (no adaptation)
  2. CONVENTIONAL_ABR      : Ladder ABR keyed solely on available bandwidth
  3. BANDWIDTH_ONLY        : Smooth bitrate scaling matching uplink * 0.75
  4. PRIORITY_ONLY         : Event-priority shedding regardless of link capacity
  5. RISK_AWARE_SEMANTIC   : Joint network + risk + ROI + twin freshness optimization
"""
from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Any


@dataclass
class NetworkState:
    bandwidth_mbps: float
    rtt_ms: float
    packet_loss_pct: float
    jitter_ms: float
    edge_load_pct: float = 35.0
    event_severity: str = "LOW"          # LOW, MEDIUM, HIGH, CRITICAL
    detection_confidence: float = 0.85
    twin_state_age_s: float = 1.2
    asset_importance: float = 0.7        # 0.0 - 1.0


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


def _compute_metrics(
    bitrate_kbps: int,
    fps: int,
    roi: bool,
    metadata_priority: str,
    inf_loc: str,
    twin_hz: float,
    state: NetworkState,
    weights: dict[str, float],
) -> tuple[float, float, float, float, float]:
    """Compute analytical performance estimates for reproducible simulation."""
    req_mbps = bitrate_kbps / 1000.0
    avail = max(0.05, state.bandwidth_mbps)
    congestion = max(0.0, (req_mbps / avail) - 0.85)
    loss_frac = state.packet_loss_pct / 100.0

    # Bandwidth saving relative to 4000 kbps baseline
    bw_saving_pct = max(0.0, min(98.0, (1.0 - req_mbps / 4.0) * 100.0))

    # Critical metadata delivery probability (separate priority channel helps dramatically)
    meta_boost = 0.0
    if metadata_priority == "CRITICAL_FIRST":
        meta_boost = 0.28
    elif metadata_priority == "ELEVATED":
        meta_boost = 0.14
    crit_prob = max(
        0.15,
        min(0.999, 1.0 - loss_frac * 1.4 - min(0.55, congestion * 0.42) + meta_boost),
    )

    # End-to-end latency estimate (queueing + RTT + inference)
    inf_ms = 24.0 if inf_loc == "EDGE" else (48.0 if inf_loc == "CLOUD" else 38.0)
    queue_ms = min(1400.0, congestion * 240.0)
    e2e_ms = state.rtt_ms * 1.4 + state.jitter_ms * 1.2 + inf_ms + queue_ms

    # Detection retention (ROI preserves PPE detail even at lower bitrate)
    res_quality = min(1.0, (bitrate_kbps / 2600.0) ** 0.32 * (fps / 15.0) ** 0.12)
    roi_bonus = 0.14 if roi else 0.0
    det_ret = max(0.35, min(0.99, res_quality + roi_bonus - min(0.25, congestion * 0.18)))

    # Digital twin freshness term
    freshness = max(0.1, min(1.0, (twin_hz / 2.0) * (1.0 - min(0.5, congestion * 0.3))))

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
        round(obj, 4),
    )


def decide_transmission(
    state: NetworkState,
    strategy: str = "RISK_AWARE_SEMANTIC",
    weights: dict[str, float] | None = None,
) -> dict[str, Any]:
    w = weights or DEFAULT_WEIGHTS
    bw = max(0.05, state.bandwidth_mbps)
    sev = SEVERITY_FACTOR.get(state.event_severity.upper(), 0.2)
    store_fwd = False
    roi = False
    meta_prio = "NORMAL"
    inf_loc = "CLOUD"
    twin_hz = 2.0

    if strategy == "FIXED_BITRATE":
        br, fps, res = 4000, 30, "1920x1080"
        rationale = "Baseline fixed 1080p stream ignoring link quality and event risk."

    elif strategy == "CONVENTIONAL_ABR":
        if bw >= 5.0:
            br, fps, res = 3200, 25, "1920x1080"
        elif bw >= 2.2:
            br, fps, res = 1800, 15, "1280x720"
        elif bw >= 0.9:
            br, fps, res = 750, 10, "854x480"
        else:
            br, fps, res = 350, 5, "640x360"
        rationale = "Bandwidth-ladder ABR without risk prioritization or ROI cropping."

    elif strategy == "BANDWIDTH_ONLY":
        target = int(min(3600, max(250, bw * 720)))
        br = target
        fps = 24 if bw >= 3.0 else (12 if bw >= 1.2 else 6)
        res = "1280x720" if br >= 1200 else "640x360"
        twin_hz = 1.5 if bw >= 2.0 else 0.5
        rationale = "Scales bitrate proportionally to uplink bandwidth without semantic priority."

    elif strategy == "PRIORITY_ONLY":
        meta_prio = "CRITICAL_FIRST" if sev >= 0.8 else ("ELEVATED" if sev >= 0.5 else "NORMAL")
        if sev >= 0.8:
            br, fps, res = 2800, 20, "1280x720"
        else:
            br, fps, res = 1200, 10, "854x480"
        rationale = "Adjusts priority and stream based on event severity only."

    else:
        # Proposed: RISK_AWARE_SEMANTIC
        strategy = "RISK_AWARE_SEMANTIC"
        risk_score = min(1.0, 0.55 * sev + 0.25 * state.asset_importance + 0.20 * min(1.0, state.twin_state_age_s / 15.0))
        is_degraded = bw < 2.5 or state.rtt_ms > 90 or state.packet_loss_pct > 2.5
        inf_loc = "EDGE" if (state.edge_load_pct < 82 and (is_degraded or sev >= 0.5)) else "CLOUD"

        if risk_score >= 0.72:
            meta_prio = "CRITICAL_FIRST"
            roi = True
            twin_hz = 2.0
            if bw >= 3.0:
                br, fps, res = 2200, 20, "1280x720"
            elif bw >= 1.0:
                br, fps, res = 920, 12, "960x540 (ROI)"
            else:
                br, fps, res = 320, 6, "640x360 (ROI)"
                store_fwd = True
            rationale = "High risk detected: prioritizing critical event metadata, ROI PPE crops, and edge inference."
        elif risk_score >= 0.42:
            meta_prio = "ELEVATED"
            roi = is_degraded
            twin_hz = 1.2 if not is_degraded else 0.8
            br = int(min(1800, max(420, bw * 550)))
            fps = 15 if bw >= 2.0 else 8
            res = "1280x720" if br >= 1100 else "854x480"
            store_fwd = bw < 0.6
            rationale = "Moderate risk: balanced semantic bitrate with elevated metadata channel."
        else:
            meta_prio = "NORMAL"
            roi = True
            twin_hz = 0.5 if is_degraded else 1.0
            br = int(min(1100, max(220, bw * 320)))
            fps = 8 if bw >= 1.5 else 4
            res = "854x480" if br >= 650 else "640x360"
            store_fwd = bw < 0.4
            rationale = "Low risk scene: aggressively reducing background video bitrate to preserve 5G/4G capacity."

    bw_save, crit_prob, e2e_ms, det_ret, obj = _compute_metrics(
        br, fps, roi, meta_prio, inf_loc, twin_hz, state, w
    )
    decision = TransmissionDecision(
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
        objective_score=obj,
        rationale=rationale,
    )
    return asdict(decision)


def compare_all_strategies(state: NetworkState, weights: dict[str, float] | None = None) -> list[dict[str, Any]]:
    strategies = [
        "FIXED_BITRATE",
        "CONVENTIONAL_ABR",
        "BANDWIDTH_ONLY",
        "PRIORITY_ONLY",
        "RISK_AWARE_SEMANTIC",
    ]
    return [decide_transmission(state, s, weights) for s in strategies]
