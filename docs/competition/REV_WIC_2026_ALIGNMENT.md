# REV Wireless Innovation Challenge 2026 — Alignment & Traceability Matrix

Official competition reference: [https://revwic.vn/](https://revwic.vn/)

> **Verification Notice:** Information below summarizes publicly accessible details published for **REV Wireless Innovation Challenge 2026** (*"Innovation in 5G Technology Applications"* / *"Đổi mới sáng tạo trong ứng dụng công nghệ 5G"*), organized by the Radio-Electronics Association of Vietnam (REV). **Team eligibility, final deadline extensions, exact sub-rubric percentages, and user survey evidence remain marked UNVERIFIED until confirmed directly on the official portal by the team.**

## Official Framework Highlights (Verified Summary)

- **Organizer:** Radio-Electronics Association of Vietnam (REV), with professional sponsorship from the Ministry of Science and Technology (MST).
- **Theme:** Innovation in 5G Technology Applications (*Đổi mới sáng tạo trong ứng dụng công nghệ 5G*).
- **Core Judging Criteria:**
  1. Creativity & Innovation (*Tính sáng tạo*)
  2. Feasibility (*Tính khả thi*)
  3. Practical Application & Impact in Vietnam (*Tính ứng dụng thực tiễn*)
  4. Development & Commercialization Potential (*Tiềm năng phát triển*)
- **Demo/PoC Scoring Progression (Reported on official materials, scale / 100):**
  - Preliminary Round (Vòng 1): ~5 pts baseline for early PoC/simulation.
  - Semifinal Round (Vòng 2 — Top 20): ~25 pts.
  - Grand Finale (Vòng 3 — Top 10): ~35 pts.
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
| Meaningful 5G integration | Heterogeneous 5G/4G/Wi-Fi fallback + offline queue + Open5GS/UERANSIM lab docs | Mode A (real), Mode B (Open5GS/UERANSIM), Mode C (simulation/tc) | `network/`, `/projects/[id]/network` | RTT, uplink throughput, jitter, loss, sync delay | `SIMULATED / LAB READY` |
| Feasibility / PoC Demo | Live interactive PBR 3D construction site + full backend + IoT simulator | 6 parametric GLB assets (31k+ tris), live WebSocket sync, zero-GPU CPU startup | `digital-twin/`, `apps/web/src/components/twin/` | Demo scenario execution (Demos 1–7) | `IMPLEMENTED` |
| Responsible AI | No facial recognition; human-in-the-loop safety review; honest metric reporting | Review workflow `PENDING_REVIEW -> CONFIRMED/FALSE_POSITIVE/RESOLVED` | `services/api/app/routers/operations.py` | False alarm review rate; 0 fabricated metrics | `IMPLEMENTED` |
| Cybersecurity & Privacy | Argon2id, rotating JWT, optional TOTP MFA, audit logs, STRIDE threat model | Security middleware, upload SHA-256 checks, RAG prompt-injection guard | `docs/security/THREAT_MODEL_STRIDE.md`, `tests/security/` | Auth/RBAC/upload pytest pass rate | `TESTED` |
| Sustainability & Economic Impact | Reduced video uplink bandwidth & preventive equipment maintenance alerts | Adaptive transmission + Isolation Forest anomaly detection | `services/api/app/services/anomaly.py` | Estimated BW saving % (simulated) | `SIMULATED` |
| Commercialization potential | Multi-tenant SaaS architecture (orgs, projects, roles, reports) | Docker Compose deployment + versioned REST API + PDF/CSV exports | `docker-compose.yml`, `services/api/app/main.py` | Pilot readiness checklist | `IMPLEMENTED` |
| Competition eligibility | Student team composition & university verification | Requires manual confirmation by team before submission on revwic.vn | N/A | Official registration receipt | `UNVERIFIED` |
