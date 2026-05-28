from functools import lru_cache
from urllib.parse import urlsplit, urlunsplit

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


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

    @property
    def async_database_url(self) -> str:
        if self.database_url.startswith("postgresql+psycopg://"):
            return self.database_url.replace(
                "postgresql+psycopg://", "postgresql+psycopg_async://", 1
            )
        if self.database_url.startswith("postgresql+psycopg_async://"):
            return self.database_url

        parsed = urlsplit(self.database_url)
        if parsed.scheme == "postgresql":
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
