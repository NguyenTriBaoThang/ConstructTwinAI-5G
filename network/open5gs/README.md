# 5G Core Laboratory & Simulation Profiles (Open5GS / UERANSIM / ns-3)

ConstructTwinAI-5G supports three **strictly separated** network evaluation modes:

1. **Mode A — Real Network (`MEASURED`):** Commercial 5G smartphone/router hotspot or enterprise CPE measuring RTT, uplink/downlink throughput, jitter, and packet loss. Do **not** assume URLLC or network slicing SLAs exist on public consumer plans.
2. **Mode B — 5G Core Lab (`LAB`):** `Open5GS` (5GC) + `UERANSIM` (simulated gNB/UE). *Important limitation:* UERANSIM validates control-plane/user-plane signaling and core QoS flows, **not** physical RF propagation or realistic MIMO radio interference.
3. **Mode C — Controlled Simulation (`SIMULATED`):** `ns-3` with `5G-LENA` or Linux `tc netem` impairment profiles (`tc qdisc add dev eth0 root netem delay 115ms 20ms loss 3.5% rate 1.2mbit`), plus the deterministic Python benchmark runner in `network/experiments/run_transmission_benchmark.py`.

## Running the Reproducible Python Benchmark (Zero Extra Hardware)

```bash
python network/experiments/run_transmission_benchmark.py
```

Outputs are labeled `"data_mode": "SIMULATED"` and written to `research/results/aim6_transmission_benchmark_simulated.{json,csv}`.
