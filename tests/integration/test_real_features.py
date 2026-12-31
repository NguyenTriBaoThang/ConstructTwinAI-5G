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


def test_preflight_does_not_consume_probe_quota(monkeypatch):
    from app.core.security import api_rate_limiter

    origin = "http://localhost:3000"
    headers = {"Origin": origin, "Access-Control-Request-Method": "POST",
               "Access-Control-Request-Headers": "authorization,content-type"}
    with TestClient(app) as client:
        monkeypatch.setattr(api_rate_limiter, "allow", lambda ip: False)
        path = "/api/v1/projects/test/network/probe-upload"
        assert client.options(path, headers=headers).status_code == 200
        rejected = client.post(path, headers={"Origin": origin})
        assert rejected.status_code == 429
        assert rejected.headers["access-control-allow-origin"] == origin
        assert int(rejected.headers["retry-after"]) > 0


def test_http_probe_campaign_and_permissions():
    with TestClient(app, base_url="http://127.0.0.1:8000") as client:
        def login(email, password):
            response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
            return {"Authorization": f"Bearer {response.json()['access_token']}"}

        admin = login("admin@constructtwin.local", "ChangeMe!Admin2026")
        observer = login("observer@constructtwin.local", "DemoPass!Obs2026")
        external = login("tenantb@deltainfra.local", "DemoPass!TenB2026")
        pid = next(p["id"] for p in client.get("/api/v1/projects", headers=admin).json() if p["code"] == "STT-PILOT-A")
        base = f"/api/v1/projects/{pid}/network"
        runs = f"{base}/probe-runs"
        # Synthetic test fixtures only, on the disposable SQLite database.
        samples = {"idle_ms": [10, 14, 12, 10, 18], "concurrent_ms": [22, 21, 90, 19, 20],
                   "upload_ms": [100, 200, 100, 200, 200], "download_ms": 50, "block_bytes": 524288}
        payload = {"campaign": "A-01", "profile": "5G", "samples": samples}
        assert client.post(runs, json=payload, headers=observer).status_code == 403
        assert client.post(f"{base}/probe-record", json={"rtt_ms": 1, "uplink_mbps": 2, "downlink_mbps": 1},
                           headers=observer).status_code == 403
        assert client.get(runs + "?campaign=A-01", headers=external).status_code == 403
        for invalid in ({"upload_ms": [1]}, {"download_ms": 0}, {"block_bytes": 100}, {"rtt_ms": 1}):
            assert client.post(runs, json={**payload, "samples": {**samples, **invalid}}, headers=admin).status_code == 422
        assert client.post(f"{base}/probe-upload", content=b"x" * (1024 * 1024 + 1), headers=admin).status_code == 413
        assert client.get(f"{base}/probe-ping?size_kb=1025", headers=admin).status_code == 422
        assert "no-store" in client.get(f"{base}/probe-ping", headers=admin).headers["cache-control"]
        result = client.post(runs, json=payload, headers=admin)
        assert result.status_code == 201, result.text
        row = result.json()
        assert row["profile"] == "LOOPBACK" and row["packet_loss_pct"] is None
        assert row["rtt_ms"] == 12.8 and row["jitter_ms"] == 4
        assert row["uplink_mbps"] == 26.214 and row["downlink_mbps"] == 83.886
        assert row["samples"] == samples and row["measured_at"].endswith("+00:00")
        assert client.get(runs + "?campaign=A-02", headers=admin).json()["runs"] == []
        history = client.get(runs + "?campaign=A-01", headers=observer).json()
        assert not history["can_write"] and history["runs"] == [row]
        for host, profile in (("192.168.5.10", "LAN"), ("[::1]", "LOOPBACK"), ("field.example.org", "5G")):
            headers = {**admin, "host": host}
            assert client.get(runs + "?campaign=A-01", headers=headers).json()["runs"] == []
            assert client.post(runs, json=payload, headers=headers).json()["profile"] == profile
        summary = next(m for m in client.get(base, headers=admin).json() if m["id"] == row["id"])
        assert summary["twin_sync_delay_ms"] is None and summary["edge_inference_ms"] is None
        assert "samples" not in summary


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
        assert any(k in body["backend"] for k in ("onnxruntime:", "opencv-hog", "ultralytics"))
        assert body["inference_ms"] > 0.0
        assert body["face_recognition_enabled"] if "face_recognition_enabled" in body else ("disabled" in body["privacy_notice"].lower())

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
        assert p_rec.json()["decision_mode"] == "SIMULATED_POLICY_DECISION"
        recorded = next(m for m in client.get(f"/api/v1/projects/{pid}/network", headers=h).json() if m["id"] == p_rec.json()["id"])
        assert recorded["source"] == "CLIENT_SUMMARY" and recorded["twin_sync_delay_ms"] is None

        # 5. OUTAGE_BLACKOUT proves Store-and-Forward event recovery quantitatively
        outage = simulate_link_trace(120, 42, "OUTAGE_BLACKOUT")
        by_s = {x["strategy"]: x for x in outage["summary"]}
        assert by_s["LYAPUNOV_SEMANTIC"]["event_recovery_rate_pct"] > by_s["FIXED_BITRATE"]["event_recovery_rate_pct"]
        assert by_s["LYAPUNOV_SEMANTIC"]["events_dropped"] == 0
        assert by_s["FIXED_BITRATE"]["events_dropped"] > 0

        # 6. AI-M3 Real Before/After ORB-RANSAC visual change detection (real OpenCV pixels!)
        from PIL import ImageDraw
        im_before = Image.new("RGB", (400, 300), (40, 50, 65))
        db1 = ImageDraw.Draw(im_before)
        for x in range(20, 380, 40):
            db1.rectangle([x, 40, x + 22, 260], outline=(180, 190, 200), width=2)
        im_after = im_before.copy()
        db2 = ImageDraw.Draw(im_after)
        # Add newly constructed orange beam + concrete wall in after-photo
        db2.rectangle([120, 90, 290, 210], fill=(235, 130, 30))
        b1_buf, b2_buf = io.BytesIO(), io.BytesIO()
        im_before.save(b1_buf, format="PNG")
        im_after.save(b2_buf, format="PNG")
        r_diff = client.post(
            f"/api/v1/projects/{pid}/progress/compare-photos",
            files={
                "before_file": ("before.png", io.BytesIO(b1_buf.getvalue()), "image/png"),
                "after_file": ("after.png", io.BytesIO(b2_buf.getvalue()), "image/png"),
            },
            headers=h,
        )
        assert r_diff.status_code == 200, r_diff.text
        d_json = r_diff.json()
        assert d_json["data_source"] == "REAL_CV"
        assert d_json["change_area_pct"] > 5.0
        assert d_json["regions_detected"] >= 1
        assert len(d_json["overlay_png_base64"]) > 200

        # 7. AI-M6 v3 KKT 5G Multi-Slice Allocator & 20-Seed Wilcoxon significance
        r_sl = client.post(
            f"/api/v1/projects/{pid}/network/allocate-slices",
            json={"total_uplink_mbps": 4.5, "mmtc_sensor_count": 120, "active_urllc_alerts": 2},
            headers=h,
        )
        assert r_sl.status_code == 200, r_sl.text
        cams = {c["camera_code"]: c["allocated_kbps"] for c in r_sl.json()["cameras"]}
        assert cams["CAM-CRANE-01"] > cams["CAM-GATE-01"]

        r_sig = client.get(f"/api/v1/projects/{pid}/network/significance?n_seeds=10", headers=h)
        assert r_sig.status_code == 200, r_sig.text
        fixed_row = next(x for x in r_sig.json()["results"] if x["strategy"] == "FIXED_BITRATE")
        assert fixed_row["wilcoxon_p_vs_lyapunov"] < 0.01

        # 8. Report exports actually respect report_type (Bug #5 regression test)
        r_net_rep = client.post(f"/api/v1/projects/{pid}/reports", json={"report_type": "NETWORK", "file_format": "CSV"}, headers=h)
        assert r_net_rep.status_code == 201
        r_net_csv = client.get(f"/api/v1/projects/{pid}/reports/{r_net_rep.json()['id']}/download", headers=h)
        assert r_net_csv.status_code == 200 and "RTT ms" in r_net_csv.text

        r_safe_rep = client.post(f"/api/v1/projects/{pid}/reports", json={"report_type": "SAFETY", "file_format": "CSV"}, headers=h)
        assert r_safe_rep.status_code == 201
        r_safe_csv = client.get(f"/api/v1/projects/{pid}/reports/{r_safe_rep.json()['id']}/download", headers=h)
        assert r_safe_csv.status_code == 200 and "Severity" in r_safe_csv.text

        # 9. Threadsafe WebSocket live broadcast verification (Bug #7 regression test)
        with client.websocket_connect(f"/api/v1/ws/projects/{pid}?token={auth['access_token']}") as ws:
            conn_msg = ws.receive_json()
            assert conn_msg["type"] == "CONNECTED"
            # The import set the last crane sequence to 902. A stale observation must not be broadcast.
            stale = client.post(
                f"/api/v1/projects/{pid}/telemetry",
                json={"device_code": "DEV-CRANE-01", "sequence_num": 777, "data_source": "SIMULATED"},
                headers=h,
            )
            assert stale.status_code == 201 and not stale.json()["applied"]
            trace_id = uuid.uuid4().hex
            post_res = client.post(
                f"/api/v1/projects/{pid}/telemetry",
                json={"device_code": "DEV-CRANE-01", "sequence_num": 907, "trace_id": trace_id,
                      "idempotency_key": f"ws-test-{trace_id}", "temperature_c": 42.0,
                      "vibration_mms": 2.3, "data_source": "SIMULATED"},
                headers=h,
            )
            assert post_res.status_code == 201 and post_res.json()["applied"]
            ws_ev = ws.receive_json()
            assert ws_ev["trace_id"] == trace_id
            assert ws_ev["type"] == "ASSET_STATE_UPDATED"
            assert ws_ev["asset_code"] == "CT-CRANE-01"

        # 10. 3GPP TR 38.901 Vietnam 5G RF Engine (private + public endpoints)
        r_rf = client.get(f"/api/v1/projects/{pid}/network/rf-map?band_key=VNPT_N78_3750&elevation_m=1.8", headers=h)
        assert r_rf.status_code == 200, r_rf.text
        rf_j = r_rf.json()
        assert rf_j["data_mode"] == "3GPP_SIMULATED"
        assert len(rf_j["cells"]) == 19 * 15
        assert rf_j["summary"]["max_sinr_db"] <= 30.05
        by_band = {b["band_key"]: b for b in rf_j["vietnam_band_comparison"]}
        assert by_band["VIETTEL_N28_700"]["floor2_deep_sinr_db"] > by_band["VNPT_N78_3750"]["floor2_deep_sinr_db"]

        r_rf_pub = client.get("/api/v1/ai/rf-map?band_key=VIETTEL_N41_2550&elevation_m=6.0")
        assert r_rf_pub.status_code == 200 and r_rf_pub.json()["band_key"] == "VIETTEL_N41_2550"

        # 11. 3GPP TS 38.331 5G Mobility Walk-Test Handover & Rel-17 IoT Energy Budget
        r_ho = client.get(f"/api/v1/projects/{pid}/network/handover-walk?seed=42", headers=h)
        assert r_ho.status_code == 200, r_ho.text
        ho_by = {s["strategy"]: s for s in r_ho.json()["summary"]}
        assert ho_by["PROPOSED_5G_DC_LYAPUNOV"]["outage_pct"] == 0.0
        assert ho_by["PROPOSED_5G_DC_LYAPUNOV"]["mean_aoi_ms"] < ho_by["SINGLE_N78_ONLY"]["mean_aoi_ms"]
        assert ho_by["PROPOSED_5G_DC_LYAPUNOV"]["ping_pong_count"] < ho_by["NAIVE_BEST_RSRP"]["ping_pong_count"]

        r_en = client.get(f"/api/v1/projects/{pid}/network/energy-budget?sensor_interval_s=5&delta_suppression_pct=72", headers=h)
        assert r_en.status_code == 200 and r_en.json()["power_saving_vs_fixed_pct"] > 50.0

        # 12. AI-M5 v3 Real NumPy rFFT Vibration Spectrum & CUSUM Trace
        r_eq = client.get(f"/api/v1/projects/{pid}/equipment", headers=h)
        assert r_eq.status_code == 200
        exc = next(e for e in r_eq.json()["equipment"] if e["asset_code"] == "CT-EXC-01")
        assert len(exc["anomaly"]["fft_spectrum"]["bins"]) >= 4
        assert len(exc["anomaly"]["cusum_series"]) >= 10

        # 13. v1.6 Unified WBS Progress across Overview vs Progress + BIM SHA-256 dedup
        r_ov = client.get(f"/api/v1/projects/{pid}", headers=h)
        r_pr = client.get(f"/api/v1/projects/{pid}/progress", headers=h)
        assert r_ov.json()["kpis"]["weighted_progress_pct"] == r_pr.json()["summary"]["actual_weighted_pct"]

        r_ifc_dup = client.post(
            f"/api/v1/projects/{pid}/bim/upload",
            files={"file": ("sample_saigon_tower.ifc", io.BytesIO(ifc_bytes), "application/octet-stream")},
            headers=h,
        )
        assert r_ifc_dup.status_code == 201 and r_ifc_dup.json().get("deduplicated") is True

        # 14. v1.6 5G MEC vs Edge vs ROI-Split Pareto & Real 3-Engine CV Benchmark
        r_mec = client.get(f"/api/v1/projects/{pid}/network/mec-pareto?n_cameras=4&fps=5&rtt_ms=18", headers=h)
        assert r_mec.status_code == 200
        vnpt_p = next(p for p in r_mec.json()["profiles"] if p["profile"] == "VNPT_5G_N78_UL")
        assert vnpt_p["recommended"] == "ROI_SPLIT_5G_MEC"
        assert vnpt_p["roi_mec_ms"] < vnpt_p["edge_ms"]

        r_cvb = client.post(
            f"/api/v1/projects/{pid}/cv/benchmark",
            files={"file": ("test.jpg", io.BytesIO(img_buf.getvalue()), "image/jpeg")},
            headers=h,
        )
        assert r_cvb.status_code == 200 and len(r_cvb.json()["results"]) == 3

        # 15. Geospatial WGS-84 RFC 7946 GeoJSON export + Hybrid BM25-RRF RAG + Document upload
        r_geo = client.get(f"/api/v1/projects/{pid}/gis/geojson", headers=h)
        assert r_geo.status_code == 200
        geo_j = r_geo.json()
        assert geo_j["type"] == "FeatureCollection"
        kinds = {f["properties"]["kind"] for f in geo_j["features"]}
        assert {"site_boundary", "building_extrusion", "hazard_zone", "gnb_sector", "asset_point"}.issubset(kinds)

        r_doc = client.post(
            f"/api/v1/projects/{pid}/documents",
            files={"file": ("wind_crane_sop.md", io.BytesIO(b"Quy dinh an toan gio giat: tam dung cau thap khi gio vuot 14 m/s."), "text/markdown")},
            headers=h,
        )
        assert r_doc.status_code == 201

        # Unaccented Vietnamese query must retrieve newly indexed SOP + live DB progress
        r_rag = client.post("/api/v1/assistant/query", json={"query": "tam dung cau thap gio vuot bao nhieu m/s", "locale": "vi"}, headers=h)
        assert r_rag.status_code == 200 and "14 m/s" in r_rag.json()["answer"]

        r_live_rag = client.post("/api/v1/assistant/query", json={"query": "tien do thi cong thuc te hien tai bao nhieu phan tram", "locale": "vi"}, headers=h)
        assert r_live_rag.status_code == 200 and any(c["doc_type"] == "LIVE_STATE" for c in r_live_rag.json()["citations"])
