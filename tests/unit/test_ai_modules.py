"""Unit tests for AI-M1/M2 PPE & tracking, AI-M5 IsolationForest, and AI-M6 network optimizer."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "api"))
sys.path.insert(0, str(ROOT / "ai" / "inference"))

from app.services.anomaly import score_equipment_telemetry
from app.services.network_optimizer import NetworkState, compare_all_strategies, decide_transmission
from safety_ppe_pipeline import Detection, SimpleIoUTracker, evaluate_ppe_compliance, point_in_polygon


def test_ppe_spatial_association_detects_missing_helmet_and_vest():
    dets = [
        Detection("person", 0.92, (100, 100, 200, 320), track_id=1),
        Detection("helmet", 0.88, (125, 95, 175, 138)),
        # Missing vest intentionally
        Detection("person", 0.90, (300, 100, 400, 320), track_id=2),
    ]
    res = evaluate_ppe_compliance(dets)
    assert len(res) == 2
    assert res[0]["has_helmet"] is True
    assert res[0]["has_vest"] is False
    assert "MISSING_VEST" in res[0]["issues"]
    assert res[1]["issues"] == ["MISSING_HELMET", "MISSING_VEST"]


def test_iou_tracker_preserves_track_ids_across_frames():
    tracker = SimpleIoUTracker()
    f1 = tracker.update([Detection("person", 0.9, (10, 10, 60, 120))])
    f2 = tracker.update([Detection("person", 0.9, (14, 12, 64, 122))])
    assert f1[0].track_id == f2[0].track_id


def test_polygon_zone_intrusion():
    poly = [(0, 0), (10, 0), (10, 10), (0, 10)]
    assert point_in_polygon(5, 5, poly) is True
    assert point_in_polygon(15, 5, poly) is False


def test_isolation_forest_anomaly_flags_extreme_spike():
    normal = [{"temperature_c": 36.0 + (i % 3) * 0.4, "vibration_mms": 2.1, "current_a": 18.0, "voltage_v": 380.0} for i in range(15)]
    normal.append({"temperature_c": 78.0, "vibration_mms": 12.5, "current_a": 36.0, "voltage_v": 380.0})
    out = score_equipment_telemetry(normal)
    assert out["anomaly_detected"] is True
    assert out["severity"] in ("WARNING", "CRITICAL")
    assert any(ch["channel"] == "vibration_mms" for ch in out["abnormal_channels"])


def test_network_optimizer_risk_aware_saves_bw_and_prioritizes_critical():
    degraded = NetworkState(bandwidth_mbps=1.1, rtt_ms=125.0, packet_loss_pct=4.2, jitter_ms=32.0, event_severity="CRITICAL", asset_importance=0.95)
    results = {r["strategy"]: r for r in compare_all_strategies(degraded)}
    fixed = results["FIXED_BITRATE"]
    prop = results["RISK_AWARE_SEMANTIC"]
    assert prop["video_bitrate_kbps"] < fixed["video_bitrate_kbps"]
    assert prop["critical_event_delivery_prob"] > fixed["critical_event_delivery_prob"]
    assert prop["roi_cropping"] is True
    assert prop["metadata_priority"] == "CRITICAL_FIRST"
    assert prop["objective_score"] > fixed["objective_score"]
