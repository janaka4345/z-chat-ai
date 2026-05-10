from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.settings import get_settings

log = logging.getLogger(__name__)


def verify_langchain_openai_import() -> None:
    """Import smoke for langchain-openai (no network)."""
    import langchain_openai  # noqa: PLC0415

    assert langchain_openai is not None


def _ping_database(engine: Engine) -> None:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    engine = create_engine(settings.database_url, pool_pre_ping=True)
    app.state.engine = engine

    if "PYTEST_CURRENT_TEST" not in os.environ:
        _ping_database(engine)
        log.info("db ping ok")
    else:
        log.info("db ping skipped under pytest")

    verify_langchain_openai_import()

    if not settings.openai_api_key:
        log.warning("OPENAI_API_KEY not set")

    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(lifespan=lifespan)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
