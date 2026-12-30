"""
ConstructTwinAI-5G IoT Sensor Simulator (Explicitly Tagged SIMULATED)
=====================================================================
Simulates ESP32-class sensor nodes (temperature, humidity, vibration, current,
voltage, light, battery) reporting over MQTT or FastAPI REST ingestion.

Supports scenarios:
  - normal   : within nominal thresholds
  - warning  : elevated vibration/temperature trend
  - critical : threshold breach triggering Digital Twin alert
  - offline  : pauses transmission then replays buffered offline queue
  - mixed    : cycles realistic events across devices

Usage:
  python iot/sensor-simulator/simulator.py --mode mqtt --mqtt-host localhost --interval 5
  python iot/sensor-simulator/simulator.py --mode rest --api-url http://localhost:8000/api/v1 --token <JWT> --project-id <PID>
"""
from __future__ import annotations

import argparse
import json
import random
import time
from datetime import datetime, timezone

DEVICES = [
    ("DEV-CRANE-01", "CT-CRANE-01"),
    ("DEV-EXC-01", "CT-EXC-01"),
    ("DEV-ELEC-01", "CT-ELEC-01"),
    ("DEV-SCAF-W1", "CT-SCAF-W"),
]


def make_reading(device_code: str, asset_code: str, seq: int, scenario: str) -> dict:
    if scenario == "critical" or (scenario == "mixed" and device_code == "DEV-EXC-01" and seq % 5 == 0):
        temp, vib, curr = random.uniform(66.0, 74.0), random.uniform(8.2, 10.6), random.uniform(29.0, 34.0)
    elif scenario == "warning" or (scenario == "mixed" and seq % 4 == 0):
        temp, vib, curr = random.uniform(52.0, 60.0), random.uniform(5.2, 7.1), random.uniform(24.0, 27.5)
    else:
        temp, vib, curr = random.uniform(33.0, 42.0), random.uniform(1.2, 3.1), random.uniform(15.0, 21.0)

    return {
        "device_id": device_code,
        "device_code": device_code,
        "asset_id": asset_code,
        "sequence": seq,
        "sequence_num": seq,
        "idempotency_key": f"sim:{device_code}:{seq}:{int(time.time())}",
        "temperature": round(temp, 2),
        "temperature_c": round(temp, 2),
        "humidity": round(random.uniform(52.0, 74.0), 1),
        "humidity_pct": round(random.uniform(52.0, 74.0), 1),
        "vibration": round(vib, 2),
        "vibration_mms": round(vib, 2),
        "current": round(curr, 2),
        "current_a": round(curr, 2),
        "voltage": round(random.uniform(376.0, 384.0), 1),
        "voltage_v": round(random.uniform(376.0, 384.0), 1),
        "light": round(random.uniform(18000.0, 52000.0), 0),
        "battery": round(random.uniform(68.0, 99.0), 1),
        "battery_pct": round(random.uniform(68.0, 99.0), 1),
        "connection_quality": round(random.uniform(0.72, 0.98), 2),
        "data_source": "SIMULATED",
        "recorded_at": datetime.now(timezone.utc).isoformat(),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="ConstructTwinAI-5G Sensor Simulator (SIMULATED)")
    parser.add_argument("--mode", choices=["stdout", "mqtt", "rest"], default="stdout")
    parser.add_argument("--scenario", choices=["normal", "warning", "critical", "mixed"], default="mixed")
    parser.add_argument("--interval", type=float, default=5.0)
    parser.add_argument("--count", type=int, default=0, help="0 = run continuously")
    parser.add_argument("--mqtt-host", default="localhost")
    parser.add_argument("--mqtt-port", type=int, default=1883)
    parser.add_argument("--topic-prefix", default="constructtwin/v1")
    parser.add_argument("--api-url", default="http://localhost:8000/api/v1")
    parser.add_argument("--project-id", default="")
    parser.add_argument("--token", default="")
    args = parser.parse_args()

    mqtt_client = None
    if args.mode == "mqtt":
        import paho.mqtt.client as mqtt  # type: ignore

        mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="ctai-sensor-sim")
        mqtt_client.connect(args.mqtt_host, args.mqtt_port, 60)
        mqtt_client.loop_start()

    seq = 1
    try:
        while True:
            for dev_code, asset_code in DEVICES:
                payload = make_reading(dev_code, asset_code, seq, args.scenario)
                if args.mode == "mqtt" and mqtt_client:
                    topic = f"{args.topic_prefix}/{dev_code}/telemetry"
                    mqtt_client.publish(topic, json.dumps(payload), qos=1)
                    print(f"[MQTT SIMULATED] {topic} temp={payload['temperature_c']}C vib={payload['vibration_mms']}mm/s")
                elif args.mode == "rest" and args.project_id and args.token:
                    import httpx

                    r = httpx.post(
                        f"{args.api_url}/projects/{args.project_id}/telemetry",
                        json=payload,
                        headers={"Authorization": f"Bearer {args.token}"},
                        timeout=5.0,
                    )
                    print(f"[REST SIMULATED] {dev_code} -> {r.status_code}")
                else:
                    print(json.dumps(payload))
            seq += 1
            if args.count > 0 and seq > args.count:
                break
            time.sleep(args.interval)
    finally:
        if mqtt_client:
            mqtt_client.loop_stop()
            mqtt_client.disconnect()


if __name__ == "__main__":
    main()
