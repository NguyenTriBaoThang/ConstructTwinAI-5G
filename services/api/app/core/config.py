"""ConstructTwinAI-5G Application Configuration."""
from __future__ import annotations

import secrets
from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "ConstructTwinAI-5G"
    APP_VERSION: str = "1.5.0-real"
    APP_DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # Security
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_LOCKOUT_ATTEMPTS: int = 5
    PASSWORD_LOCKOUT_MINUTES: int = 15
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    COOKIE_SECURE: bool = False

    # Bootstrap
    SEED_DEMO_DATA: bool = True
    BOOTSTRAP_ADMIN_EMAIL: str = "admin@constructtwin.local"
    BOOTSTRAP_ADMIN_PASSWORD: str = "ChangeMe!Admin2026"
    BOOTSTRAP_ADMIN_NAME: str = "System Administrator"

    # Database
    DATABASE_URL: str = "sqlite:///./constructtwin.db"
    REDIS_URL: str = "redis://localhost:6379/0"

    # Storage
    STORAGE_BACKEND: str = "local"
    LOCAL_STORAGE_DIR: str = "./storage"
    MAX_UPLOAD_SIZE_BYTES: int = 25 * 1024 * 1024  # 25 MB

    # MQTT
    MQTT_ENABLED: bool = False
    MQTT_HOST: str = "localhost"
    MQTT_PORT: int = 1883
    MQTT_TLS_ENABLED: bool = False
    MQTT_USERNAME: str = ""
    MQTT_PASSWORD: str = ""
    MQTT_TOPIC_PREFIX: str = "constructtwin/v1"

    # AI & RAG
    AI_DEVICE: str = "cpu"
    AI_DETECTOR_BACKEND: str = "adapter-standby"
    AI_MODEL_WEIGHTS_DIR: str = "../../ai/weights"
    AI_CONFIDENCE_THRESHOLD: float = 0.40
    AI_ENABLE_FACE_RECOGNITION: bool = False
    RAG_LLM_PROVIDER: str = "grounded-extractive"
    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    LLM_MODEL: str = ""

    # Digital Twin freshness threshold (seconds)
    STALE_THRESHOLD_SECONDS: int = 120

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def resolved_secret_key(self) -> str:
        if self.JWT_SECRET_KEY and "CHANGE_ME" not in self.JWT_SECRET_KEY:
            return self.JWT_SECRET_KEY
        # Ephemeral dev key warning — production MUST supply JWT_SECRET_KEY
        if not hasattr(self, "_ephemeral_key"):
            object.__setattr__(self, "_ephemeral_key", secrets.token_urlsafe(48))
        return getattr(self, "_ephemeral_key")

    @property
    def storage_path(self) -> Path:
        p = Path(self.LOCAL_STORAGE_DIR).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
