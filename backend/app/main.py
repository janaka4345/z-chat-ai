from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.persistence.session import (
    dispose_async_engine,
    get_async_engine,
    get_session_factory,
)
from app.settings import get_settings

log = logging.getLogger(__name__)


def verify_langchain_openai_import() -> None:
    """Import smoke for langchain-openai (no network)."""
    import langchain_openai  # noqa: PLC0415

    assert langchain_openai is not None


async def _ping_database(engine: AsyncEngine) -> None:
    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    async_engine = get_async_engine()
    app.state.async_engine = async_engine
    app.state.session_factory = get_session_factory()

    if "PYTEST_CURRENT_TEST" not in os.environ:
        await _ping_database(async_engine)
        log.info("db ping ok")
    else:
        log.info("db ping skipped under pytest")

    verify_langchain_openai_import()

    if not settings.openai_api_key:
        log.warning("OPENAI_API_KEY not set")

    try:
        yield
    finally:
        await dispose_async_engine()


app = FastAPI(lifespan=lifespan)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
