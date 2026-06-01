from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.api.router import api_router
from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import AppError
from app.persistence.session import (
    dispose_async_engine,
    get_async_engine,
    get_session_factory,
)
from app.request_context import request_id_ctx
from app.services.merge_worker import MergeQueueWorker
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

    merge_worker: MergeQueueWorker | None = None
    if "PYTEST_CURRENT_TEST" not in os.environ:
        merge_worker = MergeQueueWorker(app.state.session_factory)
        merge_worker.start()
        log.info("merge queue worker started")

    try:
        yield
    finally:
        if merge_worker is not None:
            await merge_worker.stop()
        await dispose_async_engine()


app = FastAPI(lifespan=lifespan)

app.include_router(api_router)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = str(uuid4())
    token = request_id_ctx.set(request_id)
    try:
        response = await call_next(request)
        response.headers["X-Request-Id"] = request_id
        return response
    finally:
        request_id_ctx.reset(token)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "details": exc.details,
        },
    )


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "code": "VALIDATION_ERROR",
            "message": "Validation error",
            "details": {"errors": exc.errors()},
        },
    )


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/me")
async def dev_current_user(
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict[str, str]:
    """Dev-only identity probe — documents X-User-Id / DEV_USER_ID resolution."""
    return {"user_id": str(user.id)}
