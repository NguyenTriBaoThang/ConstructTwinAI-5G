"""
Reproducible AI-M6 v2 Multi-Seed Lyapunov Simulation & 5-Way Ablation Runner
=============================================================================
Outputs strictly tagged `data_mode: "SIMULATED"` to research/results/.
"""
from __future__ import annotations

import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.services.network_optimizer import run_ablation_study, simulate_link_trace  # noqa: E402

OUT_DIR = ROOT / "research" / "results"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def main() -> None:
    trace = simulate_link_trace(n_slots=120, seed=42, scenario="CRANE_HANDOVER_5G_4G")
    ablation = run_ablation_study(seeds=[42, 101, 2026, 777, 999], n_slots=120)

    out_json = OUT_DIR / "aim6_v2_lyapunov_ablation_simulated.json"
    out_csv = OUT_DIR / "aim6_v2_lyapunov_summary_simulated.csv"
    out_abl_csv = OUT_DIR / "aim6_v2_ablation_simulated.csv"

    out_json.write_text(json.dumps({
        "experiment": "AI-M6-V2-LYAPUNOV-AND-ABLATION",
        "data_mode": "SIMULATED",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "trace_summary": trace["summary"],
        "ablation": ablation,
        "disclaimer": trace["disclaimer"],
    }, indent=2), encoding="utf-8")

    with out_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(trace["summary"][0].keys()))
        w.writeheader()
        w.writerows(trace["summary"])

    with out_abl_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(ablation[0].keys()))
        w.writeheader()
        w.writerows(ablation)

    print("=== AI-M6 v2 120-slot Crane Handover Trace (SIMULATED, seed=42) ===")
    for r in trace["summary"]:
        print(f"  {r['strategy']:22s} obj={r['mean_objective']:.4f} bw_save={r['mean_bw_saving_pct']:5.1f}% deliv={r['mean_critical_delivery_pct']:5.2f}% lat={r['mean_e2e_latency_ms']:5.1f}ms aoi={r['mean_aoi_ms']:6.1f}ms")
    print("=== 5-Way Ablation (5 seeds mean ± std, SIMULATED) ===")
    for a in ablation:
        print(f"  {a['variant']:26s} obj={a['obj_mean']:.4f}±{a['obj_std']:.4f} bw_save={a['bw_save_mean_pct']:5.1f}% deliv={a['delivery_mean_pct']:5.2f}% aoi={a['aoi_mean_ms']:6.1f}ms")


if __name__ == "__main__":
    main()
