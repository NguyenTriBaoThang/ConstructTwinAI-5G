"""Recompute a BROWSER_HTTP_V1 JSON export offline with the Python standard library."""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from math import ceil, isclose, isfinite
from pathlib import Path
from statistics import fmean

DEFAULT = Path(__file__).resolve().parents[2] / "research/results/http_probe_loopback.json"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def verify(report: dict) -> list[dict]:
    """Check calculations and scope consistency. This cannot authenticate a client or network."""
    require(report["protocol"] == "BROWSER_HTTP_V1", "Unexpected protocol")
    workload = report["workload"]
    budget = workload["cameras"] * workload["mbps_per_camera"]
    deadline = workload["deadline_ms"]
    require(0 < budget <= 128 and 0 < deadline <= 500, "Invalid workload")
    groups = defaultdict(list)
    seen = set()
    for run in report["runs"]:
        require(run["id"] not in seen, "Duplicate run ID")
        seen.add(run["id"])
        require(run["mode"] == "MEASURED" and run["source"] == report["protocol"], "Unexpected source")
        require(run["campaign"] == report["campaign"] and run["endpoint"] == report["endpoint"], "Mixed campaign")
        profile = run["profile"]
        if report["scope"] in ("LOOPBACK", "LAN"):
            require(profile == report["scope"], "Local target with a wireless label")
        else:
            require(report["scope"] == "UNVERIFIED" and profile in ("5G", "4G", "WIFI", "UNKNOWN"), "Unexpected scope")
        s = run["samples"]
        idle, busy, uploads = s["idle_ms"], s["concurrent_ms"], s["upload_ms"]
        require(len(idle) == len(busy) == len(uploads) == 5 and s["block_bytes"] == 524288, "Incomplete run")
        require(all(isfinite(t) and 0 < t <= 30000 for t in idle + busy + uploads + [s["download_ms"]]), "Invalid time")
        kbit = s["block_bytes"] * 8 / 1000
        metrics = {
            "rtt_ms": fmean(idle),
            "jitter_ms": fmean(abs(a - b) for a, b in zip(idle, idle[1:])),
            "uplink_mbps": kbit / fmean(uploads),
            "downlink_mbps": kbit / s["download_ms"],
        }
        for key, expected in metrics.items():
            require(isclose(run[key], expected, abs_tol=0.000501, rel_tol=0), f"Mismatch in {key}")
        groups[profile].extend((a, b, kbit / u) for a, b, u in zip(idle, busy, uploads))

    summary = report["summary"]
    require(len(summary) == len(groups) > 0 and {r["profile"] for r in summary} == set(groups), "Invalid groups")
    for row in summary:
        idle, busy, rates = zip(*groups[row["profile"]])
        n = len(rates)
        expected = {
            "runs": n // 5, "rounds": n,
            "matched": sum(u >= budget and b <= deadline for u, b in zip(rates, busy)),
            "late": sum(b > deadline for b in busy), "slow": sum(u < budget for u in rates),
            "idle_p95_ms": sorted(idle)[ceil(0.95 * n) - 1],
            "concurrent_p95_ms": sorted(busy)[ceil(0.95 * n) - 1],
            "uplink_p10_mbps": sorted(rates)[ceil(0.10 * n) - 1],
        }
        for key, value in expected.items():
            require(isclose(row[key], value, rel_tol=1e-12), f"Summary mismatch in {key}")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", nargs="?", type=Path, default=DEFAULT)
    args = parser.parse_args()
    try:
        summary = verify(json.loads(args.report.read_text(encoding="utf-8-sig")))
    except (OSError, ValueError, KeyError, TypeError, OverflowError) as exc:
        parser.error(str(exc))
    for row in summary:
        print(f"{row['profile']} | {row['matched']}/{row['rounds']} matched | "
              f"p95 idle {row['idle_p95_ms']:.2f} ms | p95 concurrent {row['concurrent_p95_ms']:.2f} ms | "
              f"p10 upload {row['uplink_p10_mbps']:.2f} Mbps")
