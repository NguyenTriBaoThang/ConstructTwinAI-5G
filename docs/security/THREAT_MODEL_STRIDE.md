# STRIDE Threat Model — ConstructTwinAI-5G

| Category | Threat Scenario | Asset at Risk | Implemented Mitigation | Residual Risk / Next Step |
| :--- | :--- | :--- | :--- | :--- |
| **Spoofing** | Credential brute-force or forged JWT | User accounts & sessions | Argon2id hashing, account lockout (5 attempts / 15m), rate limiting, short-lived JWT + rotating refresh tokens, optional TOTP MFA | Add external IdP / hardware FIDO2 keys in production |
| **Spoofing** | Rogue IoT node publishing fake telemetry | Asset states & alerts | Device `auth_token_hash` column, `data_source` provenance flag, production MQTT ACL/TLS directives | Provision per-device mTLS X.509 certificates |
| **Tampering** | Malicious BIM/file upload (path traversal, oversized file) | API server storage | `Path(filename).name` stripping, allowlisted extensions (`.ifc/.glb/.gltf/.geojson/.json`), 25 MB cap, SHA-256 checksum, stored outside webroot | Integrate ClamAV malware scanning on upload pipeline |
| **Tampering** | Duplicate / out-of-order telemetry corrupting twin state | Digital Twin state accuracy | Idempotency keys, sequence ordering, reliability-weighted fusion, immutable `asset_events` log | Add cryptographic payload signatures from edge gateway |
| **Repudiation** | Disputed incident resolution or progress override | Safety & contract integrity | Immutable `audit_logs` capturing actor `user_id`, action, resource, IP, outcome, timestamp | Forward audit logs to append-only SIEM |
| **Information Disclosure** | Cross-tenant project/document leakage (incl. RAG) | Tenant construction data | Strict backend `require_project_permission` & RAG scope filtering **prior** to TF-IDF retrieval | Add PostgreSQL Row-Level Security (RLS) policies |
| **Information Disclosure** | Worker biometric/privacy violation | Worker privacy | Facial recognition disabled by default (`AI_ENABLE_FACE_RECOGNITION=false`) | Add automatic face/license-plate blurring on edge streams |
| **Denial of Service** | API flood or oversized request payloads | API availability | In-memory sliding-window rate limiter + Nginx `limit_req_zone` + pagination limits | Move rate limiter state to Redis for multi-worker deployments |
| **Elevation of Privilege** | Prompt injection via AI Assistant attempting commands | Safety-critical systems | Read-only extractive RAG with regex policy guard; zero shell/device control tools | Add LLM guardrail classifier when enabling external LLMs |
| **Elevation of Privilege** | Frontend-only role bypass | Admin & review endpoints | Zero reliance on UI hiding; every protected route validates RBAC on FastAPI | Run continuous DAST scans (OWASP ZAP) in staging |
