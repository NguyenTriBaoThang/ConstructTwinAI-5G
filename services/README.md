# Service Module Boundaries

To avoid unnecessary distributed-system overhead during the MVP phase, ConstructTwinAI-5G runs as a **clean modular monolith** inside `services/api/`.

| Service Directory | Responsibility | Current Deployment |
| :--- | :--- | :--- |
| `services/api/` | FastAPI REST, OpenAPI, WebSocket, orchestration | Active container / uvicorn |
| `services/auth/` | Argon2id, JWT rotation, TOTP MFA, 10-role RBAC | `services/api/app/core/` |
| `services/digital-twin/` | AI-M7 State Fusion & freshness engine | `services/api/app/services/fusion.py` |
| `services/ai-engine/` | AI-M1/M2/M5/M8 inference & adapters | `ai/inference/` + `services/api/app/services/` |
| `services/iot-gateway/` | MQTT-to-Twin subscriber bridge | `services/api/app/services/mqtt_bridge.py` |
| `services/streaming/` | MediaMTX RTSP/WebRTC configuration | Optional Docker profile `streaming` |
| `services/network-optimizer/` | AI-M6 Risk-Aware Semantic Transmission | `services/api/app/services/network_optimizer.py` |
| `services/notification/` | Alert deduplication & escalation queue | `services/api/app/routers/operations.py` |
| `services/reporting/` | PDF (`reportlab`) & CSV generation | `services/api/app/services/report_generator.py` |
