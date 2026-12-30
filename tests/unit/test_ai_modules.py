"""Unit tests for AI-M1/M2 v2 (ByteTrackLite + Debouncer), AI-M5 v2 (Ensemble IF+CUSUM), and AI-M6 v2 (Lyapunov + IMT-2020)."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "api"))
sys.path.insert(0, str(ROOT / "ai" / "inference"))

from app.services.anomaly import score_equipment_telemetry
from app.services.network_optimizer import (
    NetworkState,
    compare_all_strategies,
    get_imt2020_comparison_matrix,
    run_ablation_study,
    simulate_link_trace,
)
from safety_ppe_pipeline import (
    ByteTrackLite,
    Detection,
    SimpleIoUTracker,
    TemporalAlertDebouncer,
    evaluate_ppe_compliance,
    point_in_polygon,
)


def test_ppe_spatial_association_detects_missing_helmet_and_vest():
    dets = [
        Detection("person", 0.92, (100, 100, 200, 320), track_id=1),
        Detection("helmet", 0.88, (125, 95, 175, 138)),
        Detection("person", 0.90, (300, 100, 400, 320), track_id=2),
    ]
    res = evaluate_ppe_compliance(dets)
    assert len(res) == 2
    assert res[0]["has_helmet"] is True
    assert res[0]["has_vest"] is False
    assert "MISSING_VEST" in res[0]["issues"]
    assert res[1]["issues"] == ["MISSING_HELMET", "MISSING_VEST"]


def test_bytetrack_lite_recovers_occluded_worker_with_low_score_box():
    tracker = ByteTrackLite(high_thresh=0.50, low_thresh=0.10, iou_thresh=0.25)
    f1 = tracker.update([Detection("person", 0.92, (10, 10, 60, 120))])
    tid = f1[0].track_id
    # Frame 2: worker partially occluded behind scaffold -> confidence dips to 0.25!
    f2 = tracker.update([Detection("person", 0.25, (12, 12, 62, 122))])
    assert len(f2) == 1 and f2[0].track_id == tid
    # Frame 3: unmatched low-score noise box MUST NOT spawn a new track
    f3 = tracker.update([Detection("person", 0.20, (400, 400, 460, 500))])
    assert len(f3) == 0


def test_temporal_alert_debouncer_suppresses_single_frame_flicker():
    deb = TemporalAlertDebouncer(min_consecutive_frames=3)
    sample = [{"track_id": 7, "confidence": 0.88, "issues": ["MISSING_HELMET"]}]
    assert deb.step(sample) == []
    assert deb.step(sample) == []
    emitted = deb.step(sample)
    assert len(emitted) == 1 and emitted[0]["incident_type"] == "MISSING_HELMET"
    assert deb.step(sample) == []  # does not spam duplicate on frame 4


def test_iou_tracker_alias_and_polygon_zone():
    t = SimpleIoUTracker()
    f1 = t.update([Detection("person", 0.9, (10, 10, 60, 120))])
    f2 = t.update([Detection("person", 0.9, (14, 12, 64, 122))])
    assert f1[0].track_id == f2[0].track_id
    poly = [(0, 0), (10, 0), (10, 10), (0, 10)]
    assert point_in_polygon(5, 5, poly) is True
    assert point_in_polygon(15, 5, poly) is False


def test_ensemble_isolation_forest_cusum_detects_spike_and_drift():
    normal = [{"temperature_c": 36.0 + (i % 3) * 0.4, "vibration_mms": 2.1, "current_a": 18.0, "voltage_v": 380.0} for i in range(15)]
    normal.append({"temperature_c": 78.0, "vibration_mms": 12.5, "current_a": 36.0, "voltage_v": 380.0})
    out = score_equipment_telemetry(normal)
    assert out["anomaly_detected"] is True
    assert out["severity"] in ("WARNING", "CRITICAL")
    assert any(ch["channel"] == "vibration_mms" for ch in out["abnormal_channels"])
    assert 0.0 < out["empirical_p_value"] <= 1.0

    # Gradual incipient bearing wear drift (moderate values, sustained rise -> CUSUM catches it!)
    drift = [{"temperature_c": 36.0 + i * 0.6, "vibration_mms": 2.0 + i * 0.35, "current_a": 18.0 + i * 0.3, "voltage_v": 380.0} for i in range(18)]
    dout = score_equipment_telemetry(drift)
    assert dout["anomaly_detected"] is True
    assert dout["cusum_max"] >= 5.5


def test_lyapunov_optimizer_beats_fixed_and_provides_ablation_and_imt2020():
    degraded = NetworkState(bandwidth_mbps=1.1, rtt_ms=125.0, packet_loss_pct=4.2, jitter_ms=32.0, event_severity="CRITICAL", asset_importance=0.95)
    results = {r["strategy"]: r for r in compare_all_strategies(degraded)}
    assert len(results) == 6
    assert results["LYAPUNOV_SEMANTIC"]["objective_score"] > results["FIXED_BITRATE"]["objective_score"]
    assert results["LYAPUNOV_SEMANTIC"]["critical_event_delivery_prob"] > results["FIXED_BITRATE"]["critical_event_delivery_prob"]

    trace = simulate_link_trace(n_slots=60, seed=42)
    assert trace["data_mode"] == "SIMULATED"
    by_strat = {r["strategy"]: r for r in trace["summary"]}
    assert by_strat["LYAPUNOV_SEMANTIC"]["mean_objective"] > by_strat["FIXED_BITRATE"]["mean_objective"]
    assert by_strat["LYAPUNOV_SEMANTIC"]["mean_critical_delivery_pct"] > by_strat["FIXED_BITRATE"]["mean_critical_delivery_pct"]

    abl = run_ablation_study(seeds=[42, 101], n_slots=40)
    assert len(abl) == 5

    imt = get_imt2020_comparison_matrix()
    assert len(imt["pillars"]) == 3
    assert len(imt["technologies"]) == 4
