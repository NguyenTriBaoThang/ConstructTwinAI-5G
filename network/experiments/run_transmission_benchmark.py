"""
Reproducible AI-M6 Adaptive Transmission Benchmark (SIMULATED)
==============================================================
Compares 5 transmission strategies across 4 wireless link profiles using the
exact deterministic optimization engine in services/api/app/services/network_optimizer.py.

Explicitly writes `data_mode: "SIMULATED"` to JSON & CSV outputs so analytical
simulation results are never conflated with real 5G field measurements.
"""
from __future__ import annotations

import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.services.network_optimizer import NetworkState, compare_all_strategies  # noqa: E402

OUT_DIR = ROOT / "research" / "results"
OUT_DIR.mkdir(parents=True, exist_ok=True)

PROFILES = [
    ("5G_SA_NOMINAL", NetworkState(bandwidth_mbps=35.0, rtt_ms=18.0, packet_loss_pct=0.2, jitter_ms=3.0, event_severity="HIGH", asset_importance=0.90)),
    ("WIFI_6_SITE", NetworkState(bandwidth_mbps=18.0, rtt_ms=26.0, packet_loss_pct=0.5, jitter_ms=6.0, event_severity="HIGH", asset_importance=0.90)),
    ("4G_LTE_MODERATE", NetworkState(bandwidth_mbps=4.5, rtt_ms=58.0, packet_loss_pct=1.6, jitter_ms=14.0, event_severity="CRITICAL", asset_importance=0.95)),
    ("DEGRADED_LINK", NetworkState(bandwidth_mbps=1.1, rtt_ms=125.0, packet_loss_pct=4.2, jitter_ms=32.0, event_severity="CRITICAL", asset_importance=0.95)),
]


def main() -> None:
    all_rows: list[dict] = []
    for pname, st in PROFILES:
        for res in compare_all_strategies(st):
            row = {"profile": pname, "data_mode": "SIMULATED", "bw_mbps": st.bandwidth_mbps, "rtt_ms": st.rtt_ms, **res}
            all_rows.append(row)

    json_path = OUT_DIR / "aim6_transmission_benchmark_simulated.json"
    csv_path = OUT_DIR / "aim6_transmission_benchmark_simulated.csv"

    json_path.write_text(json.dumps({
        "experiment": "AI-M6-TRANSMISSION-BENCHMARK",
        "data_mode": "SIMULATED",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "Deterministic analytical simulation comparing rule-based baseline strategies. Not real 5G field measurements.",
        "rows": all_rows,
    }, indent=2), encoding="utf-8")

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(all_rows[0].keys()))
        writer.writeheader()
        writer.writerows(all_rows)

    print(f"Saved {len(all_rows)} SIMULATED benchmark rows:")
    print(f"  JSON: {json_path}")
    print(f"  CSV : {csv_path}")


if __name__ == "__main__":
    main()
