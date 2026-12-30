"""ConstructTwinAI-5G FastAPI Application Entrypoint."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.security import api_rate_limiter
from app.routers import auth, operations, platform, projects
from app.services.mqtt_bridge import mqtt_bridge
from app.services.seed import seed_all

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure schema exists and idempotently seed RBAC & demo data (local dev)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_all(db)
    finally:
        db.close()
    mqtt_bridge.start()
    yield
    mqtt_bridge.stop()


app = FastAPI(
    title="ConstructTwinAI-5G API",
    version=settings.APP_VERSION,
    description=(
        "Intelligent Digital Twin Framework for Real-Time Construction Progress Monitoring, "
        "Occupational Safety and Operational Optimization over 5G Networks. "
        "Target: REV Wireless Innovation Challenge 2026."
    ),
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
    docs_url=f"{settings.API_V1_PREFIX}/docs",
    redoc_url=f"{settings.API_V1_PREFIX}/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    ip = request.client.host if request.client else "unknown"
    if not api_rate_limiter.allow(ip):
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded."})
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(projects.router, prefix=settings.API_V1_PREFIX)
app.include_router(operations.router, prefix=settings.API_V1_PREFIX)
app.include_router(platform.router, prefix=settings.API_V1_PREFIX)
