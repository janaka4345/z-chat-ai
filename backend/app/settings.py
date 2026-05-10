from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    app_secret: str = Field(..., min_length=16, description="Server secret for future crypto/session use")
    openai_api_key: str | None = Field(default=None, description="Optional until chat features land")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

