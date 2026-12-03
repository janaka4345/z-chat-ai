from functools import lru_cache
from urllib.parse import urlsplit, urlunsplit
from uuid import UUID

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DEV_USER_ID = UUID("00000000-0000-4000-8000-000000000001")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    app_secret: str = Field(
        ..., min_length=16, description="Server secret for future crypto/session use"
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
