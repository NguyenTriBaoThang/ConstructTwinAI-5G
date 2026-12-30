# ConstructTwinAI-5G

> **An Intelligent Digital Twin Framework for Real-Time Construction Progress Monitoring, Occupational Safety and Operational Optimization over 5G Networks.**
>
> *Vietnamese:* **Hệ thống bản sao số thông minh phục vụ giám sát tiến độ, an toàn lao động và tối ưu vận hành công trường xây dựng thời gian thực ứng dụng AI, IoT và công nghệ 5G.**
>
> **Competition Target:** [REV Wireless Innovation Challenge 2026](https://revwic.vn/)

[English](./README.md) • [Tiếng Việt](./README.vi.md) • [Project Status](./PROJECT_STATUS.md) • [REV WIC 2026 Alignment](./docs/competition/REV_WIC_2026_ALIGNMENT.md)

---

## 1. Overview & Scientific Integrity

ConstructTwinAI-5G is a modular, full-stack, research-oriented Digital Twin platform connecting physical construction assets, IoT sensor telemetry, AI safety/anomaly pipelines, and 5G/4G/Wi-Fi adaptive transmission to an interactive PBR-textured **3D Command Center**.

**Strict Honesty Guarantees:**
- Zero fabricated AI accuracy (mAP/F1), commercial 5G latency claims, or user survey statistics.
- All simulated telemetry, demo safety incidents, and analytical network benchmarks are explicitly tagged **`SIMULATED`**.
- **No autonomous remote control** of tower cranes, heavy machinery, or electrical systems.
- **No facial recognition** or worker identity inference by default.

## 2. Core Features

- **Realistic PBR 3D Digital Twin (React Three Fiber + 6 GLB assets):** Parametric multi-part construction site (`construction_site_tower.glb`, `tower_crane_tc6015.glb`, `excavator_pc200.glb`, `dump_truck_hd.glb`, `site_environment.glb`, `worker_ppe.glb`) totaling **31,728 triangles / 1.25 MB** with embedded PBR textures. Supports floor isolation, exploded view, safety zones, heatmap, distance measurement, external GLB/glTF import, and live WebSocket state sync.
- **Security & Multi-Tenant RBAC:** Argon2id password hashing, JWT access + rotating refresh tokens with family replay revocation, optional TOTP MFA, account lockout, 10 backend-enforced roles, strict cross-tenant isolation, and immutable audit logs.
- **AI & Research Modules:**
  - `AI-M1 / AI-M2`: Spatial person–helmet–vest association, `SimpleIoUTracker` (ByteTrack-style), ray-casting polygon zone intrusion.
  - `AI-M3`: Component-weighted construction progress verification linked to BIM/GLB assets.
  - `AI-M5`: `scikit-learn` `IsolationForest` equipment anomaly detection (vibration, temperature, current, voltage).
  - `AI-M6` *(Primary REV WIC Contribution)*: **Risk-Aware & Network-Aware Semantic Transmission Optimizer** comparing 5 strategies across wireless profiles.
  - `AI-M7`: Digital Twin State Fusion Engine (idempotency deduplication, sequence ordering, conflict resolution, staleness flags).
  - `AI-M8`: Bilingual VI/EN RBAC-scoped RAG Technical Assistant with source citations and prompt-injection policy guard.
- **Reports:** Real PDF (`reportlab`) and UTF-8 CSV exports generated directly from database records.
- **Bilingual UI:** Full Vietnamese (`vi`) / English (`en`) switching and reduced-motion accessibility mode.

## 3. Architecture Diagram

See [docs/architecture/SYSTEM_ARCHITECTURE.md](./docs/architecture/SYSTEM_ARCHITECTURE.md) and editable [system_architecture.drawio](./docs/architecture/system_architecture.drawio).

```mermaid
flowchart LR
    Site["Construction Site (Cameras / ESP32 Wi-Fi / Equipment)"] --> Net["5G / 4G / Wi-Fi Gateway + Offline Queue"]
    Net --> Edge["Mosquitto MQTT • MediaMTX • AI-M6 Optimizer"]
    Edge --> API["FastAPI Core (Auth / RBAC / AI-M7 Fusion / WS)"]
    API --> DB["PostgreSQL + PostGIS + TimescaleDB + pgvector / Redis / MinIO"]
    API <--> Web["Next.js 15 + React Three Fiber 3D Command Center"]
```

## 4. Quick Start (Local — Zero GPU, Zero External Paid APIs)

### Prerequisites
- Python 3.12+
- Node.js 20+
- Optional: Docker & Docker Compose v2+

### Backend (FastAPI — SQLite dev default)
```bash
cp .env.example .env
pip install -r services/api/requirements.txt
cd services/api
uvicorn app.main:app --reload --port 8000
```
API docs: `http://localhost:8000/api/v1/docs`

### Frontend (Next.js 15 App Router)
```bash
cd apps/web
npm install --legacy-peer-deps
npm run dev
```
Web app: `http://localhost:3000` • Public 3D Demo: `http://localhost:3000/demo`

### Docker Compose (Full PostgreSQL + PostGIS + TimescaleDB + pgvector + Redis + Mosquitto + MinIO)
```bash
cp .env.example .env
docker compose up -d --build
# Optional profiles: monitoring (Prometheus/Grafana), streaming (MediaMTX), simulation (IoT simulator)
docker compose --profile monitoring --profile streaming up -d
```

## 5. Regenerating 3D Assets & Running Experiments

```bash
# Regenerate all 6 textured PBR GLB assets
python digital-twin/converters/generate_site_assets.py

# Run reproducible AI-M6 5G adaptive transmission benchmark (SIMULATED)
python network/experiments/run_transmission_benchmark.py

# Run IoT sensor simulator (tagged SIMULATED)
python iot/sensor-simulator/simulator.py --mode mqtt --mqtt-host localhost --interval 5
```

## 6. Demo Evaluation Accounts (DEV / DEMO ONLY)

> Change all default passwords before any public or production deployment.

| Role | Email | Password |
| :--- | :--- | :--- |
| Super Admin | `admin@constructtwin.local` | `ChangeMe!Admin2026` |
| Project Manager | `pm@constructtwin.local` | `DemoPass!PM2026` |
| Safety Officer | `safety@constructtwin.local` | `DemoPass!Safe2026` |
| Site Engineer | `site@constructtwin.local` | `DemoPass!Site2026` |
| Client / Observer (Read-only) | `observer@constructtwin.local` | `DemoPass!Obs2026` |
| Isolated Tenant B User | `tenantb@deltainfra.local` | `DemoPass!TenB2026` |

## 7. Testing

```bash
python -m pytest tests/unit tests/integration tests/security -v
cd apps/web && npm run typecheck && npm test && npm run build
```

## 8. Key Documentation Links

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — Honest implementation checklist
- [REV_WIC_2026_ALIGNMENT.md](./docs/competition/REV_WIC_2026_ALIGNMENT.md) — Competition traceability matrix
- [RBAC_MATRIX.md](./docs/security/RBAC_MATRIX.md) — 10-role authorization matrix
- [THREAT_MODEL_STRIDE.md](./docs/security/THREAT_MODEL_STRIDE.md) — Security threat analysis
- [DATABASE_ERD.md](./docs/database/DATABASE_ERD.md) — Normalized schema diagram
- [ASSET_LICENSES.md](./digital-twin/models/ASSET_LICENSES.md) — 3D asset provenance & licenses

## 9. License

MIT License — Copyright (c) 2026 Nguyễn Tri Bão Thắng. See [LICENSE](./LICENSE).
