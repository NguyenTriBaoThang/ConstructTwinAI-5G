"""Integration tests for v1.2 REAL features: IFC parser, CSV import, OpenCV CV detect, Real Probe & Outage Blackout."""
from __future__ import annotations

import io
import os
import sys
import tempfile
import uuid
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
_tmp_db = Path(tempfile.gettempdir()) / f"ctai_test_real_{uuid.uuid4().hex[:8]}.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db}"
os.environ["MQTT_ENABLED"] = "false"
sys.path.insert(0, str(ROOT / "services" / "api"))

from fastapi.testclient import TestClient
from app.main import app
from app.services.network_optimizer import simulate_link_trace


def test_real_ifc_csv_cv_probe_and_blackout_recovery():
    with TestClient(app) as client:
        auth = client.post("/api/v1/auth/login", json={"email": "admin@constructtwin.local", "password": "ChangeMe!Admin2026"}).json()
        h = {"Authorization": f"Bearer {auth['access_token']}"}
        projs = client.get("/api/v1/projects", headers=h).json()
        pid = next(p["id"] for p in projs if p["code"] == "STT-PILOT-A")

        # 1. Real ISO 10303-21 IFC file parsing
        ifc_bytes = (ROOT / "digital-twin" / "bim" / "sample_saigon_tower.ifc").read_bytes()
        r_ifc = client.post(
            f"/api/v1/projects/{pid}/bim/upload",
            files={"file": ("sample_saigon_tower.ifc", io.BytesIO(ifc_bytes), "application/octet-stream")},
            headers=h,
        )
        assert r_ifc.status_code == 201, r_ifc.text
        assert r_ifc.json()["parsed_objects"] == 11
        assert r_ifc.json()["parser"] in ("ifcopenshell", "iso-10303-21-step")

        # 2. Real CSV sensor import + idempotency dedup on re-upload
        uniq_csv = f"sample_{uuid.uuid4().hex[:6]}.csv"
        csv_bytes = (ROOT / "iot" / "sensor-simulator" / "sample_telemetry_import.csv").read_bytes()
        r_csv1 = client.post(
            f"/api/v1/projects/{pid}/telemetry/import-csv",
            files={"file": (uniq_csv, io.BytesIO(csv_bytes), "text/csv")},
            headers=h,
        )
        assert r_csv1.status_code == 201, r_csv1.text
        assert r_csv1.json()["imported"] >= 5
        r_csv2 = client.post(
            f"/api/v1/projects/{pid}/telemetry/import-csv",
            files={"file": (uniq_csv, io.BytesIO(csv_bytes), "text/csv")},
            headers=h,
        )
        assert r_csv2.status_code == 201
        assert r_csv2.json()["duplicates_suppressed"] >= 5

        # 3. Real OpenCV 5.1 pixel-level CV inference (zero fabricated PPE scores!)
        img_buf = io.BytesIO()
        Image.new("RGB", (640, 360), (24, 34, 48)).save(img_buf, format="JPEG")
        r_cv = client.post(
            f"/api/v1/projects/{pid}/cv/detect",
            files={"file": ("test.jpg", io.BytesIO(img_buf.getvalue()), "image/jpeg")},
            data={"camera_key": "pytest-cam", "zone_polygon_json": "[[0.1,0.1],[0.9,0.1],[0.9,0.9],[0.1,0.9]]"},
            headers=h,
        )
        assert r_cv.status_code == 200, r_cv.text
        body = r_cv.json()
        assert body["data_source"] == "REAL_CV"
        assert "opencv-hog" in body["backend"] or "ultralytics" in body["backend"]
        assert body["inference_ms"] > 0.0

        # 4. Real network echo probe + MEASURED persistence feeding LYAPUNOV_SEMANTIC
        p_ping = client.get(f"/api/v1/projects/{pid}/network/probe-ping?size_kb=64", headers=h)
        assert p_ping.status_code == 200 and len(p_ping.content) == 64 * 1024
        p_up = client.post(f"/api/v1/projects/{pid}/network/probe-upload", content=b"x" * 16384, headers=h)
        assert p_up.status_code == 200 and p_up.json()["received_bytes"] == 16384
        p_rec = client.post(
            f"/api/v1/projects/{pid}/network/probe-record",
            json={"profile": "REAL_WIFI_TEST", "rtt_ms": 14.2, "jitter_ms": 2.1, "packet_loss_pct": 0.0, "uplink_mbps": 42.5, "downlink_mbps": 88.0},
            headers=h,
        )
        assert p_rec.status_code == 201 and p_rec.json()["mode"] == "MEASURED"
        assert p_rec.json()["lyapunov_decision"]["strategy"] == "LYAPUNOV_SEMANTIC"

        # 5. OUTAGE_BLACKOUT proves Store-and-Forward event recovery quantitatively
        outage = simulate_link_trace(120, 42, "OUTAGE_BLACKOUT")
        by_s = {x["strategy"]: x for x in outage["summary"]}
        assert by_s["LYAPUNOV_SEMANTIC"]["event_recovery_rate_pct"] > by_s["FIXED_BITRATE"]["event_recovery_rate_pct"]
        assert by_s["LYAPUNOV_SEMANTIC"]["events_dropped"] == 0
        assert by_s["FIXED_BITRATE"]["events_dropped"] > 0
