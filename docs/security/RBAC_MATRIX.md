# RBAC Permission Matrix — ConstructTwinAI-5G

All permissions are **enforced on the FastAPI backend** (`services/api/app/core/rbac.py`) with **organization-level and project-level tenant isolation**. Frontend visibility is strictly a UX convenience, never a security boundary.

| Permission | Super Admin | Org Admin | Project Mgr | Site Eng | Safety Off. | BIM Eng | IoT Tech | AI Res. | Worker | Observer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `admin:read` / `admin:write` | ✅ | — | — | — | — | — | — | — | — | — |
| `org:read` / `org:write` | ✅ | ✅ | read | — | — | — | — | — | — | — |
| `project:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `project:write` | ✅ | ✅ | ✅ | — | — | — | — | — | — | — |
| `bim:read` / `bim:write` | ✅ | ✅ | read | read | — | ✅ | — | — | — | read |
| `digital_twin:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `digital_twin:write` | ✅ | ✅ | ✅ | — | — | ✅ | — | — | — | — |
| `progress:read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ |
| `progress:write` | ✅ | ✅ | ✅ | ✅ | — | — | — | — | ✅ | — |
| `progress:verify` | ✅ | ✅ | ✅ | — | — | — | — | — | — | — |
| `safety:read` | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ | read |
| `safety:write` | ✅ | ✅ | — | ✅ | ✅ | — | — | — | ✅ | — |
| `safety:review` | ✅ | ✅ | ✅ | — | ✅ | — | — | — | — | — |
| `equipment:read` / `write` | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | read | — | read |
| `iot:read` / `iot:write` | ✅ | ✅ | read | read | read | read | ✅ | read | — | — |
| `telemetry:ingest` | ✅ | — | — | — | — | — | ✅ | — | — | — |
| `camera:read` / `camera:write` | ✅ | ✅ | read | read | read | — | ✅ | read | — | — |
| `network:read` / `network:write` | ✅ | ✅ | ✅ | read | read | — | ✅ | ✅ | — | read |
| `ai:read` / `ai:write` | ✅ | read | read | — | — | — | — | ✅ | — | — |
| `assistant:query` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| `alerts:read` / `alerts:write` | ✅ | ✅ | ✅ | read | ✅ | read | ✅ | read | read | — |
| `reports:read` / `export` | ✅ | ✅ | ✅ | read | ✅ | read | — | ✅ | — | read |
| `audit:read` | ✅ | ✅ | — | — | — | — | — | — | — | — |

## Automated Enforcement Verification

See `tests/security/test_rbac_isolation.py` covering:
- Unauthenticated access rejection (`401`)
- Cross-tenant project access rejection (`403`)
- Observer attempting mutation (`progress/verify`, `safety/review`) rejection (`403`)
- Worker attempting `admin/audit-logs` rejection (`403`)
