# REV Wireless Innovation Challenge 2026 — Alignment & Traceability Matrix

Official competition reference: [https://revwic.vn/](https://revwic.vn/)

> The [competition portal](https://revwic.vn/#cong-nghe-5g) publishes its scoring and technology guidance in [the tech section of the site data](https://revwic.vn/data/content.json). Team eligibility, registration and on-site user evidence still require confirmation.

## Official Framework Highlights (Verified Summary)

- **Organizer:** Radio-Electronics Association of Vietnam (REV), with professional sponsorship from the Ministry of Science and Technology (MST).
- **Theme:** Innovation in 5G Technology Applications (*Đổi mới sáng tạo trong ứng dụng công nghệ 5G*).
- **Scoring by round** as published on 31 December 2026. The eight technical areas on the Research page are internal evaluation categories.

| Assessment area | Preliminary | Semifinal | Final |
| --- | ---: | ---: | ---: |
| Local problem and Vietnamese context | 15 | 10 | 5 |
| User research and evidence | 15 | 10 | 5 |
| Social impact, inclusion and sustainability | 15 | 10 | 10 |
| Engineering fit and use of 5G | 15 | 15 | 10 |
| Originality | 15 | 15 | 15 |
| Ethics, safety and responsible AI | 10 | 5 | 5 |
| Roadmap, presentation and defence | 10 | 10 | 15 |
| Demonstration or prototype | 5 | 25 | 35 |
| Total | 100 | 100 | 100 |

- **Evaluation Principles:**
  - Independent evaluation by at least 3 judges.
  - Software/simulation PoCs are evaluated on credibility and are not automatically penalized against hardware prototypes.
  - Teams must **not** assume advanced network slicing, guaranteed URLLC, or private 5G availability on public commercial networks without backup plans.

## Traceability Matrix

| Official Criterion | Project Feature | Technical Implementation | Evidence in Repo | Evaluation Metric | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Practical problem in Vietnam | Unified construction monitoring (progress, safety, equipment, connectivity) | FastAPI + Next.js + 3D Twin + RBAC across 14 modules | `apps/web/`, `services/api/` | Workflow completion, alert review turnaround | `IMPLEMENTED` |
| Target users | 10 construction roles (PM, Safety Officer, Site Engineer, BIM, IoT, Worker, Observer) | Backend-enforced RBAC + tenant isolation | `services/api/app/core/rbac.py`, `docs/security/RBAC_MATRIX.md` | Cross-tenant rejection tests (`403`) | `TESTED` |
| Evidence of user needs | Structured field interview / survey plan | No fabricated survey responses included | `research/` | Survey sample size (pending) | `UNVERIFIED / PLANNED` |
| Technical innovation (5G) | **AI-M6 Risk-Aware & Network-Aware Semantic Transmission** | Multi-objective optimizer balancing critical delivery, freshness, detection retention, BW, latency | `services/api/app/services/network_optimizer.py`, `research/results/` | BW saving %, critical delivery prob., E2E latency, objective score | `TESTED (SIMULATED)` |
| Meaningful 5G integration | Compare operator-labelled 5G/4G/Wi-Fi under concurrent uploads | [Browser protocol and fallback plan](HTTP_FIELD_TEST.vi.md) | `/projects/[id]/network`, exported JSON | HTTP p95 RTT, UL p10, fraction meeting both workload targets | `LOCAL TESTED / FIELD PENDING` |
| Feasibility / PoC Demo | Live interactive PBR 3D construction site + full backend + IoT simulator | 6 parametric GLB assets (31k+ tris), live WebSocket sync, zero-GPU CPU startup | `digital-twin/`, `apps/web/src/components/twin/` | Demo scenario execution (Demos 1–7) | `IMPLEMENTED` |
| Responsible AI | No facial recognition; human-in-the-loop safety review; honest metric reporting | Review workflow `PENDING_REVIEW -> CONFIRMED/FALSE_POSITIVE/RESOLVED` | `services/api/app/routers/operations.py` | False alarm review rate; 0 fabricated metrics | `IMPLEMENTED` |
| Cybersecurity & Privacy | Argon2id, rotating JWT, optional TOTP MFA, audit logs, STRIDE threat model | Security middleware, upload SHA-256 checks, RAG prompt-injection guard | `docs/security/THREAT_MODEL_STRIDE.md`, `tests/security/` | Auth/RBAC/upload pytest pass rate | `TESTED` |
| Sustainability & Economic Impact | Reduced video uplink bandwidth & preventive equipment maintenance alerts | Adaptive transmission + Isolation Forest anomaly detection | `services/api/app/services/anomaly.py` | Estimated BW saving % (simulated) | `SIMULATED` |
| Commercialization potential | Multi-tenant SaaS architecture (orgs, projects, roles, reports) | Docker Compose deployment + versioned REST API + PDF/CSV exports | `docker-compose.yml`, `services/api/app/main.py` | Pilot readiness checklist | `IMPLEMENTED` |
| Competition eligibility | Student team composition & university verification | Requires manual confirmation by team before submission on revwic.vn | N/A | Official registration receipt | `UNVERIFIED` |
