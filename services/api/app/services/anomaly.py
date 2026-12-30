"""
AI-M5: Equipment Anomaly Detection (scikit-learn Isolation Forest)
==================================================================
Detects abnormal temperature, vibration, current, and voltage patterns
on construction equipment telemetry. Does NOT claim RUL (remaining useful life)
prediction because run-to-failure datasets are not attached.
"""
from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest

FEATURE_KEYS = ("temperature_c", "vibration_mms", "current_a", "voltage_v")
DEFAULT_BASELINES = {
    "temperature_c": (36.0, 5.5, 65.0),   # mean, std, critical_threshold
    "vibration_mms": (2.2, 0.9, 7.5),
    "current_a": (18.0, 3.8, 32.0),
    "voltage_v": (380.0, 6.0, 415.0),
}


def score_equipment_telemetry(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Fit an IsolationForest baseline on normal/historical window rows (or synthetic
    reference envelope if fewer than 12 rows exist) and score the latest reading.
    """
    if not rows:
        return {
            "anomaly_detected": False,
            "anomaly_score": 0.0,
            "severity": "NORMAL",
            "abnormal_channels": [],
            "model": "IsolationForest",
            "recommended_action": "No telemetry rows available yet.",
            "disclaimer": "Anomaly detection only; does not estimate remaining useful life (RUL).",
        }

    def _to_vec(r: dict[str, Any]) -> list[float]:
        return [
            float(r.get("temperature_c") if r.get("temperature_c") is not None else 36.0),
            float(r.get("vibration_mms") if r.get("vibration_mms") is not None else 2.2),
            float(r.get("current_a") if r.get("current_a") is not None else 18.0),
            float(r.get("voltage_v") if r.get("voltage_v") is not None else 380.0),
        ]

    X = np.array([_to_vec(r) for r in rows], dtype=np.float64)
    latest = X[-1]

    # Use historical window when sufficient; otherwise anchor on nominal operating envelope
    if len(X) >= 12:
        train_X = X[:-1]
    else:
        rng = np.random.default_rng(42)
        train_X = np.column_stack([
            rng.normal(DEFAULT_BASELINES[k][0], DEFAULT_BASELINES[k][1], size=60)
            for k in FEATURE_KEYS
        ])

    clf = IsolationForest(n_estimators=100, contamination=0.08, random_state=42)
    clf.fit(train_X)
    raw_score = float(clf.decision_function(latest.reshape(1, -1))[0])
    # Map decision_function (typical [-0.35, +0.25]) -> [0, 1] risk score
    risk = float(np.clip(0.5 - raw_score * 2.2, 0.0, 1.0))

    abnormal_channels: list[dict[str, Any]] = []
    for idx, key in enumerate(FEATURE_KEYS):
        mean, std, crit = DEFAULT_BASELINES[key]
        val = float(latest[idx])
        z = abs(val - mean) / max(std, 1e-6)
        if z >= 2.6 or (key != "voltage_v" and val >= crit) or (key == "voltage_v" and abs(val - 380.0) >= 35.0):
            abnormal_channels.append({
                "channel": key,
                "value": round(val, 2),
                "z_score": round(z, 2),
                "threshold": crit,
            })

    is_anom = risk >= 0.62 or len(abnormal_channels) > 0
    if risk >= 0.80 or any(c["z_score"] >= 4.0 for c in abnormal_channels):
        severity = "CRITICAL"
        action = "Schedule immediate physical inspection by certified technician (no remote auto-shutdown)."
    elif is_anom:
        severity = "WARNING"
        action = "Monitor trend closely and inspect bearing/electrical load on next shift."
    else:
        severity = "NORMAL"
        action = "Operating within expected envelope."

    return {
        "anomaly_detected": is_anom,
        "anomaly_score": round(risk, 4),
        "severity": severity,
        "abnormal_channels": abnormal_channels,
        "model": "IsolationForest (scikit-learn)",
        "window_size": len(X),
        "recommended_action": action,
        "disclaimer": "Heuristic/IsolationForest anomaly score; does not claim RUL without run-to-failure datasets.",
    }
