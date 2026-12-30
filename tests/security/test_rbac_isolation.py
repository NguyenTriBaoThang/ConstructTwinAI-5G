"""Security tests: unauthenticated access, RBAC denial, cross-tenant isolation, and upload validation."""
from __future__ import annotations

import io
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.gettempdir()}/ctai_test_sec.db"
os.environ["MQTT_ENABLED"] = "false"
sys.path.insert(0, str(ROOT / "services" / "api"))

from fastapi.testclient import TestClient
from app.main import app


def _token(client: TestClient, email: str, password: str) -> str:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return r.json()["access_token"]


def test_rbac_and_cross_tenant_isolation():
    with TestClient(app) as client:
        # Unauthenticated rejected
        assert client.get("/api/v1/projects").status_code == 401
        assert client.get("/api/v1/admin/audit-logs").status_code == 401

        sa_tok = _token(client, "admin@constructtwin.local", "ChangeMe!Admin2026")
        sa_h = {"Authorization": f"Bearer {sa_tok}"}
        projs = client.get("/api/v1/projects", headers=sa_h).json()
        proj_a = next(p["id"] for p in projs if p["code"] == "STT-PILOT-A")

        # Tenant B user CANNOT access Tenant A project (cross-tenant isolation!)
        tb_tok = _token(client, "tenantb@deltainfra.local", "DemoPass!TenB2026")
        tb_h = {"Authorization": f"Bearer {tb_tok}"}
        assert client.get(f"/api/v1/projects/{proj_a}", headers=tb_h).status_code == 403
        assert client.get(f"/api/v1/projects/{proj_a}/digital-twin", headers=tb_h).status_code == 403

        # Observer CAN read project, CANNOT verify progress, review safety, or access audit logs
        obs_tok = _token(client, "observer@constructtwin.local", "DemoPass!Obs2026")
        obs_h = {"Authorization": f"Bearer {obs_tok}"}
        assert client.get(f"/api/v1/projects/{proj_a}", headers=obs_h).status_code == 200
        assert client.get("/api/v1/admin/audit-logs", headers=obs_h).status_code == 403
        assert client.post(f"/api/v1/projects/{proj_a}/safety", json={"incident_type": "MISSING_HELMET"}, headers=obs_h).status_code == 403

        # BIM upload blocks unsafe extensions (.exe / .sh)
        bad_file = {"file": ("exploit.sh", io.BytesIO(b"#!/bin/sh\necho bad"), "text/plain")}
        up = client.post(f"/api/v1/projects/{proj_a}/bim/upload", files=bad_file, headers=sa_h)
        assert up.status_code == 400
