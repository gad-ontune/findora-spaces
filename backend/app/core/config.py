from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"), env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "Findora Spaces"
    environment: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"
    secret_key: str = "dev-only-secret-change-me"
    frontend_url: str = "http://localhost:3000"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    trusted_hosts: str = ""

    database_url: str = (
        "postgresql+psycopg://findora:findora_dev_password@localhost:5455/findora"
    )
    # Optional. Redis is only needed for Celery and shared rate limits. Leave it
    # blank on a single free-tier web service; the app falls back to an
    # in-process limiter and runs notification/maintenance work inline.
    redis_url: str = ""
    task_mode: Literal["inline", "celery"] = "inline"
    run_scheduler: bool = False
    auto_create_tables: bool = True
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_recycle: int = 1800

    session_cookie_name: str = "findora_session"
    csrf_cookie_name: str = "findora_csrf"
    session_ttl_hours: int = 168
    cookie_secure: bool = False
    otp_debug: bool = True
    otp_ttl_minutes: int = 10
    login_max_attempts: int = 8

    upload_dir: str = "uploads"
    public_media_base: str = "/media"
    max_upload_mb: int = 25
    s3_bucket: str = ""
    s3_region: str = ""
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    cdn_base_url: str = ""

    map_tile_style_url: str = "https://tiles.openfreemap.org/styles/liberty"
    geocoding_provider_url: str = "https://nominatim.openstreetmap.org"
    google_client_id: str = ""

    mpesa_env: str = "sandbox"
    mpesa_consumer_key: str = ""
    mpesa_consumer_secret: str = ""
    mpesa_shortcode: str = "174379"
    mpesa_passkey: str = ""
    mpesa_callback_url: str = "http://localhost:8000/api/v1/payments/callback"
    mpesa_callback_secret: str = "dev-callback-secret"
    mpesa_mock: bool = True

    sms_provider: str = "mock"
    sms_api_key: str = ""
    sms_sender_id: str = "FINDORA"
    email_provider: str = "mock"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    email_from: str = "hello@findora.co.ke"
    whatsapp_provider: str = "mock"
    whatsapp_token: str = ""
    whatsapp_phone_id: str = ""

    push_provider: str = "mock"
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:hello@findora.co.ke"

    default_freshness_days: int = 14
    availability_reminder_days: int = 3

    @field_validator("database_url", mode="after")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Accept the plain URLs managed hosts (Render, Heroku) hand out.

        The app uses psycopg 3, so ``postgres://`` and ``postgresql://``
        connection strings must select the psycopg dialect.
        """
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://") :]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @model_validator(mode="after")
    def enforce_production_hardening(self) -> "Settings":
        """Refuse to boot production with development-grade settings.

        Failing fast here is safer than serving a production deployment that
        leaks OTP codes, accepts HTTP session cookies or fakes payments.
        """
        if self.environment != "production":
            return self
        problems: list[str] = []
        if self.debug:
            problems.append("DEBUG must be false")
        if not self.cookie_secure:
            problems.append("COOKIE_SECURE must be true behind HTTPS")
        if self.otp_debug:
            problems.append("OTP_DEBUG must be false")
        if self.mpesa_mock:
            problems.append("MPESA_MOCK must be false with real Daraja credentials")
        weak_secrets = {
            "dev-only-secret-change-me",
            "change-me-to-a-long-random-value-in-production",
            "test-only-secret-key",
        }
        if self.secret_key in weak_secrets or len(self.secret_key) < 32:
            problems.append("SECRET_KEY must be a long random value")
        if self.auto_create_tables:
            problems.append("AUTO_CREATE_TABLES must be false; run alembic instead")
        if any(
            origin.startswith(("http://localhost", "http://127.0.0.1"))
            for origin in self.cors_origin_list
        ):
            problems.append("CORS_ORIGINS must not point at localhost")
        if self.task_mode == "celery" and not self.redis_url:
            problems.append("TASK_MODE=celery requires REDIS_URL")
        if self.task_mode == "celery" and self.run_scheduler:
            problems.append(
                "RUN_SCHEDULER must be false with TASK_MODE=celery; use the Celery beat service"
            )
        if problems:
            raise ValueError(
                "Insecure production configuration: " + "; ".join(problems) + "."
            )
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def trusted_host_list(self) -> list[str]:
        return [h.strip() for h in self.trusted_hosts.split(",") if h.strip()]

    @property
    def web_push_enabled(self) -> bool:
        return (
            self.push_provider == "webpush"
            and bool(self.vapid_public_key)
            and bool(self.vapid_private_key)
        )

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
