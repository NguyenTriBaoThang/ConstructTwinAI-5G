"""
AI-M5 v2: Ensemble Equipment Anomaly Detection (Isolation Forest + CUSUM Drift + Robust MAD)
=============================================================================================
Theoretical Foundation:
  - Isolation Forest: Liu, Ting & Zhou (IEEE ICDM 2008, DOI:10.1109/ICDM.2008.17).
  - Combined with EWMA/CUSUM temporal drift detection (catches gradual bearing wear!)
    and Median Absolute Deviation (MAD) robust z-score (resistant to outlier masking).

Does NOT claim Remaining Useful Life (RUL) estimation without run-to-failure datasets.
"""
from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest

FEATURE_KEYS = ("temperature_c", "vibration_mms", "current_a", "voltage_v")
DEFAULT_BASELINES = {
    "temperature_c": (36.0, 5.5, 65.0),
    "vibration_mms": (2.2, 0.9, 7.5),
    "current_a": (18.0, 3.8, 32.0),
    "voltage_v": (380.0, 6.0, 415.0),
}


def _cusum_score(series: np.ndarray, mu: float, sigma: float, k: float = 0.5) -> float:
    """One-sided positive Page-CUSUM detecting sustained upward drift."""
    if len(series) < 3:
        return 0.0
    s_pos = 0.0
    max_s = 0.0
    z = (series - mu) / max(sigma, 1e-6)
    for val in z:
        s_pos = max(0.0, s_pos + float(val) - k)
        if s_pos > max_s:
            max_s = s_pos
    return max_s


def score_equipment_telemetry(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Ensemble anomaly detector fusing:
      1. IsolationForest (multivariate point anomaly)
      2. Robust MAD Z-score (per-channel spike attribution)
      3. Page-CUSUM (temporal drift / incipient wear trend)
      4. Empirical tail percentile (conformal-style calibration against historical window)
    """
    if not rows:
        return {
            "anomaly_detected": False,
            "anomaly_score": 0.0,
            "iforest_score": 0.0,
            "cusum_max": 0.0,
            "empirical_p_value": 1.0,
            "anomaly_kind": "NONE",
            "severity": "NORMAL",
            "abnormal_channels": [],
            "model": "Ensemble (IsolationForest + MAD + CUSUM)",
            "window_size": 0,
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

    if len(X) >= 12:
        train_X = X[:-1]
    else:
        rng = np.random.default_rng(42)
        train_X = np.column_stack([
            rng.normal(DEFAULT_BASELINES[k][0], DEFAULT_BASELINES[k][1], size=60)
            for k in FEATURE_KEYS
        ])

    clf = IsolationForest(n_estimators=120, contamination=0.08, random_state=42)
    clf.fit(train_X)
    train_raw = clf.decision_function(train_X)
    latest_raw = float(clf.decision_function(latest.reshape(1, -1))[0])
    iforest_risk = float(np.clip(0.5 - latest_raw * 2.2, 0.0, 1.0))

    # Conformal-style empirical p-value: fraction of calibration points as extreme or worse
    p_value = float((1 + np.sum(train_raw <= latest_raw)) / (len(train_raw) + 1))

    abnormal_channels: list[dict[str, Any]] = []
    cusum_max = 0.0
    for idx, key in enumerate(FEATURE_KEYS):
        mean, std, crit = DEFAULT_BASELINES[key]
        col = train_X[:, idx]
        med = float(np.median(col))
        mad = float(np.median(np.abs(col - med))) * 1.4826
        robust_sigma = max(mad, std * 0.65, 1e-6)
        val = float(latest[idx])
        z_mad = abs(val - med) / robust_sigma
        z_nom = abs(val - mean) / max(std, 1e-6)
        c_val = _cusum_score(X[-10:, idx], mean, std) if key != "voltage_v" else 0.0
        cusum_max = max(cusum_max, c_val)

        if (
            z_nom >= 2.6
            or z_mad >= 3.5
            or c_val >= 5.5
            or (key != "voltage_v" and val >= crit)
            or (key == "voltage_v" and abs(val - 380.0) >= 35.0)
        ):
            abnormal_channels.append({
                "channel": key,
                "value": round(val, 2),
                "z_score": round(max(z_nom, z_mad), 2),
                "cusum": round(c_val, 2),
                "threshold": crit,
            })

    # Ensemble score combining Isolation Forest + normalized CUSUM drift
    cusum_norm = float(np.clip(cusum_max / 10.0, 0.0, 1.0))
    ensemble_risk = float(np.clip(0.68 * iforest_risk + 0.32 * cusum_norm, 0.0, 1.0))

    has_spike = any(c["z_score"] >= 3.0 for c in abnormal_channels)
    has_drift = cusum_max >= 5.5
    if has_spike and has_drift:
        kind = "SPIKE_AND_DRIFT"
    elif has_spike:
        kind = "POINT_SPIKE"
    elif has_drift:
        kind = "TEMPORAL_DRIFT"
    else:
        kind = "NONE"

    is_anom = ensemble_risk >= 0.58 or len(abnormal_channels) > 0
    if ensemble_risk >= 0.78 or any(c["z_score"] >= 4.0 for c in abnormal_channels):
        severity = "CRITICAL"
        action = "Schedule immediate physical inspection by certified technician (no remote auto-shutdown)."
    elif is_anom:
        severity = "WARNING"
        action = "Monitor CUSUM drift & inspect bearings/electrical load on next shift."
    else:
        severity = "NORMAL"
        action = "Operating within expected envelope."

    return {
        "anomaly_detected": is_anom,
        "anomaly_score": round(ensemble_risk, 4),
        "iforest_score": round(iforest_risk, 4),
        "cusum_max": round(cusum_max, 2),
        "empirical_p_value": round(p_value, 4),
        "anomaly_kind": kind,
        "severity": severity,
        "abnormal_channels": abnormal_channels,
        "model": "Ensemble (IsolationForest + MAD + CUSUM)",
        "window_size": len(X),
        "recommended_action": action,
        "disclaimer": "Ensemble anomaly score with empirical tail p-value; does not claim RUL without run-to-failure datasets.",
    }
