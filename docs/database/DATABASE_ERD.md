# Database ERD & Schema Strategy

```mermaid
erDiagram
    organizations ||--o{ organization_members : has
    organizations ||--o{ projects : owns
    users ||--o{ organization_members : joins
    users ||--o{ project_members : assigned
    users ||--o{ sessions : owns
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : included
    projects ||--o{ project_zones : defines
    projects ||--o{ buildings : contains
    buildings ||--o{ floors : has
    projects ||--o{ assets : tracks
    assets ||--|| asset_states : latest
    assets ||--o{ asset_events : history
    projects ||--o{ bim_models : stores
    bim_models ||--o{ bim_objects : contains
    assets ||--o{ asset_mappings : links
    bim_objects ||--o{ asset_mappings : links
    projects ||--o{ devices : registers
    devices ||--o{ sensors : exposes
    devices ||--o{ telemetry : emits
    projects ||--o{ cameras : mounts
    cameras ||--o{ video_streams : serves
    projects ||--o{ safety_incidents : tracks
    projects ||--o{ alerts : triggers
    projects ||--o{ construction_tasks : schedules
    construction_tasks ||--o{ progress_records : records
    assets ||--o{ maintenance_orders : maintains
    projects ||--o{ network_measurements : records
    projects ||--o{ documents : indexes
    documents ||--o{ document_embeddings : chunks
    ai_models ||--o{ model_versions : versions
    experiments ||--o{ experiment_results : yields
```

## Portability & Indexing

- All primary keys use UUID strings (`String(36)`), compatible across **PostgreSQL 16** (Docker production) and **SQLite** (local dev/tests).
- Tenant-scoped tables carry both `organization_id` and `project_id` with composite indexes on high-write time-series tables (`asset_events`, `telemetry`, `network_measurements`, `audit_logs`).
- Docker Compose (`infrastructure/docker/init-postgres.sql`) enables `timescaledb`, `postgis`, and `vector` (`pgvector`) extensions.
