# System Architecture — ConstructTwinAI-5G

## End-to-End Flow (Mermaid)

```mermaid
flowchart LR
    subgraph SITE["Physical Construction Site"]
        CAM["IP / Smartphone Cameras"]
        IOT["ESP32 Sensor Nodes (Wi-Fi)"]
        EQ["Tower Crane / Excavator / Truck"]
    end

    subgraph NET["Wireless & 5G Connectivity"]
        GW["Site Gateway / 5G CPE Router"]
        LINK["5G / 4G LTE / Wi-Fi 6 (+ Offline Queue)"]
    end

    subgraph EDGE["Edge & Ingestion Layer"]
        MQTT["Eclipse Mosquitto MQTT Broker"]
        MEDIA["MediaMTX (RTSP / WebRTC)"]
        OPT["AI-M6 Network-Aware Optimizer"]
    end

    subgraph CORE["Platform Core (FastAPI + Workers)"]
        API["FastAPI REST + Authenticated WS"]
        AUTH["Auth / Argon2id / JWT / RBAC"]
        FUSION["AI-M7 State Fusion Engine"]
        AI["AI-M1/M2 Safety • AI-M5 IsolationForest • AI-M8 RAG"]
        REP["Report Exporter (PDF / CSV)"]
    end

    subgraph DATA["Data Platform"]
        PG["PostgreSQL + PostGIS + TimescaleDB + pgvector"]
        RD["Redis Cache / Queue"]
        S3["MinIO / Object Storage"]
    end

    subgraph UI["Presentation Layer"]
        WEB["Next.js 15 App Router"]
        TWIN["React Three Fiber PBR GLB Viewer"]
    end

    CAM --> MEDIA --> OPT
    IOT --> GW --> LINK --> MQTT --> FUSION
    EQ --> IOT
    OPT --> AI --> FUSION
    AUTH --> API
    FUSION --> PG
    FUSION --> API
    API --> RD
    API --> S3
    API --> REP
    API <-->|REST + WebSocket| WEB
    WEB --> TWIN
```

## Safety Boundary

Bidirectional communication is strictly restricted to **authorized non-safety-critical configuration and workflow operations** (e.g., adaptive streaming rate hints, acknowledgement messages, inspection updates). **No autonomous remote control** of heavy machinery, tower cranes, electrical panels, or safety-critical infrastructure is permitted in ConstructTwinAI-5G.

## Editable Architecture Diagram

Open [system_architecture.drawio](./system_architecture.drawio) in [diagrams.net](https://app.diagrams.net/) or VS Code Draw.io Integration to edit layers and export SVG/PNG.
