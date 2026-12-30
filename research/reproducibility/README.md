# Research & Reproducibility Guide

## Research Questions
- **RQ1:** Safety event detection accuracy under realistic site conditions.
- **RQ2:** Multi-source physical-to-digital state synchronization accuracy & freshness.
- **RQ3:** Bandwidth savings vs. critical event retention via AI-M6 risk-aware semantic transmission.
- **RQ4:** Performance across 4G, 5G, Wi-Fi, and degraded link profiles.
- **RQ5:** Digital twin freshness & delivery resilience during link degradation/recovery.
- **RQ6:** Observed usability benefits & limitations from construction users (pending real surveys).

## Reproducing Current Analytical Benchmarks (`SIMULATED`)
```bash
python network/experiments/run_transmission_benchmark.py
```
Outputs:
- `research/results/aim6_transmission_benchmark_simulated.json`
- `research/results/aim6_transmission_benchmark_simulated.csv`

All results in these files are explicitly labeled `data_mode: "SIMULATED"` and represent deterministic analytical baseline comparisons — NOT commercial 5G field measurements.
