from functools import cached_property, lru_cache
from urllib.parse import urlsplit, urlunsplit
from uuid import UUID

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DEV_USER_ID = UUID("00000000-0000-4000-8000-000000000001")


def _parse_admin_user_ids(raw: str) -> frozenset[UUID]:
    parsed: set[UUID] = set()
    for part in raw.split(","):
        token = part.strip()
        if not token:
            continue
        parsed.add(UUID(token))
    return frozenset(parsed)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    env: str = Field(
        default="dev",
        validation_alias="ENV",
        description="Runtime environment name ('dev' enables local X-User-Id fallback)",
    )
    database_url: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    app_secret: str = Field(
        ..., min_length=16, description="Server secret for HMAC bearer tokens"
    )
    admin_user_ids: str = Field(
        default="",
        validation_alias="ADMIN_USER_IDS",
        description="Comma-separated allowlist of admin user UUIDs",
    )
    openai_api_key: str | None = Field(
        default=None, description="Optional until chat features land"
    )
    dev_user_id: UUID | None = Field(
        default=None,
        validation_alias="DEV_USER_ID",
        description="Dev identity when X-User-Id header is absent",
    )
    context_token_threshold: int = Field(
        default=8000,
        ge=1,
        validation_alias="CONTEXT_TOKEN_THRESHOLD",
        description="Token budget before adaptive context summarization kicks in",
    )
    context_recent_turns: int = Field(
        default=12,
        ge=1,
        validation_alias="CONTEXT_RECENT_TURNS",
        description="Recent turns kept verbatim in hybrid context assembly",
    )
    summarizer_fallback_turns: int = Field(
        default=6,
        ge=1,
        validation_alias="SUMMARIZER_FALLBACK_TURNS",
        description="Turns retained when summarizer fails (warning envelope path)",
    )
    merge_max_attempts: int = Field(
        default=5,
        ge=1,
        validation_alias="MERGE_MAX_ATTEMPTS",
        description="Max merge worker retries before DLQ",
    )
    merge_retry_base_seconds: int = Field(
        default=30,
        ge=1,
        validation_alias="MERGE_RETRY_BASE_SECONDS",
        description="Base backoff seconds for merge worker retries",
    )
    enable_in_process_merge_worker: bool = Field(
        default=False,
        validation_alias="ENABLE_IN_PROCESS_MERGE_WORKER",
        description="Opt-in flag to run the merge queue worker inside the FastAPI lifespan (local dev)",
    )
    cron_secret: str | None = Field(
        default=None,
        validation_alias="CRON_SECRET",
        description="Bearer secret for internal serverless merge-queue tick endpoint (falls back to APP_SECRET)",
    )
    merge_tick_batch_size: int = Field(
        default=25,
        ge=1,
        le=200,
        validation_alias="MERGE_TICK_BATCH_SIZE",
        description="Maximum number of due merge events processed per serverless cron tick",
    )
    stream_lock_ttl_seconds: int = Field(
        default=120,
        ge=1,
        validation_alias="STREAM_LOCK_TTL_SECONDS",
        description="TTL in seconds before an unclosed branch stream lock is treated as stale and auto-expired",
    )
    openai_model: str = Field(
        default="gpt-4o-mini",
        validation_alias="OPENAI_MODEL",
        description="Default OpenAI chat model for streaming",
    )
    sentry_dsn: str | None = Field(
        default=None,
        validation_alias="SENTRY_DSN",
        description="Optional Sentry DSN — leave unset to disable error reporting",
    )
    ff_private_alpha: bool = Field(
        default=False,
        validation_alias="FF_PRIVATE_ALPHA",
        description="When false, gated branch/merge/thread routes return 404",
    )
    rate_limit_enabled: bool = Field(
        default=True,
        validation_alias="RATE_LIMIT_ENABLED",
        description="Enable application-level rate limiting via slowapi",
    )
    rate_limit_messages: str = Field(
        default="30/minute",
        validation_alias="RATE_LIMIT_MESSAGES",
        description="Rate limit for POST /api/v1/branches/{id}/messages",
    )
    rate_limit_fork: str = Field(
        default="60/minute",
        validation_alias="RATE_LIMIT_FORK",
        description="Rate limit for POST /api/v1/branches/{id}/fork",
    )
    rate_limit_merge: str = Field(
        default="30/minute",
        validation_alias="RATE_LIMIT_MERGE",
        description="Rate limit for POST /api/v1/branches/{id}/merge",
    )

    @field_validator("admin_user_ids")
    @classmethod
    def _validate_admin_user_ids(cls, value: str) -> str:
        _parse_admin_user_ids(value)
        return value

    @property
    def is_dev(self) -> bool:
        return self.env.strip().lower() == "dev"

    @cached_property
    def parsed_admin_user_ids(self) -> frozenset[UUID]:
        return _parse_admin_user_ids(self.admin_user_ids)

    @property
    def async_database_url(self) -> str:
        if self.database_url.startswith("postgresql+psycopg://"):
            return self.database_url.replace(
                "postgresql+psycopg://", "postgresql+psycopg_async://", 1
            )
        if self.database_url.startswith("postgresql+psycopg_async://"):
            return self.database_url

        parsed = urlsplit(self.database_url)
        if parsed.scheme in ("postgresql", "postgres"):
            return urlunsplit(
                (
                    "postgresql+psycopg_async",
                    parsed.netloc,
                    parsed.path,
                    parsed.query,
                    parsed.fragment,
                )
            )
        return self.database_url


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
