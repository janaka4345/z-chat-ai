from __future__ import annotations

import json
import logging
import math
import os
import time
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import make_asgi_app
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.api.router import api_router
from app.auth.dependencies import CurrentUser, get_current_user
from app.dependencies.feature_flags import require_private_alpha
from app.errors.exceptions import AppError
from app.observability.logging import (
    access_log,
    configure_observability_logging,
    outcome_from_status_code,
)
from app.observability.metrics import inc_unhandled_exceptions
from app.observability.sentry import init_sentry
from app.persistence.session import (
    dispose_async_engine,
    get_async_engine,
    get_session_factory,
)
from app.rate_limit import limiter
from app.request_context import request_id_ctx
from app.services.merge_worker import MergeQueueWorker
from app.settings import get_settings

configure_observability_logging()
log = logging.getLogger(__name__)


def verify_langchain_openai_import() -> None:
    """Import smoke for langchain-openai (no network)."""
    import langchain_openai

    assert langchain_openai is not None


async def _ping_database(engine: AsyncEngine) -> None:
    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    init_sentry(settings.sentry_dsn)
    configure_observability_logging()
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
    if (
        settings.enable_in_process_merge_worker
        and "PYTEST_CURRENT_TEST" not in os.environ
    ):
        merge_worker = MergeQueueWorker(app.state.session_factory)
        merge_worker.start()
        log.info("in-process merge queue worker started")

    try:
        yield
    finally:
        if merge_worker is not None:
            await merge_worker.stop()
        await dispose_async_engine()


app = FastAPI(lifespan=lifespan)
app.state.limiter = limiter

_default_cors_origins = [
    "http://localhost:3000",
    "https://z-chat-ai-frontend.vercel.app",
    "https://z-chat-ai.orynlabs.site",
]
_extra_cors = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[*_default_cors_origins, *_extra_cors],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-User-Id", "X-Request-Id"],
)

app.include_router(api_router)
app.mount("/metrics", make_asgi_app())


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = str(uuid4())
    token = request_id_ctx.set(request_id)
    start = time.perf_counter()
    status_code = 500
    try:
        response = await call_next(request)
        status_code = response.status_code
        response.headers["X-Request-Id"] = request_id
        return response
    finally:
        request_id_ctx.reset(token)
        latency_ms = round((time.perf_counter() - start) * 1000, 2)
        user_id: str | None = getattr(request.state, "user_id", None)
        if user_id is None and get_settings().is_dev:
            user_id_header = request.headers.get("X-User-Id")
            if user_id_header:
                try:
                    user_id = str(UUID(user_id_header))
                except ValueError:
                    user_id = None
        access_log.info(
            json.dumps(
                {
                    "request_id": request_id,
                    "user_id": user_id,
                    "route": request.url.path,
                    "method": request.method,
                    "status_code": status_code,
                    "latency_ms": latency_ms,
                    "outcome": outcome_from_status_code(status_code),
                    "timestamp": datetime.now(UTC).isoformat(),
                }
            )
        )


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(
    _request: Request, exc: RateLimitExceeded
) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={
            "code": "RATE_LIMIT_EXCEEDED",
            "message": "Rate limit exceeded",
            "details": {"limit": str(exc.detail)},
        },
    )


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


def _sanitize_validation_value(value: Any) -> Any:
    if isinstance(value, float) and not math.isfinite(value):
        return str(value)
    if isinstance(value, dict):
        return {k: _sanitize_validation_value(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_sanitize_validation_value(item) for item in value]
    return value


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "code": "VALIDATION_ERROR",
            "message": "Validation error",
            "details": {"errors": _sanitize_validation_value(exc.errors())},
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(
    _request: Request, exc: Exception
) -> JSONResponse:
    request_id = request_id_ctx.get() or ""
    log.exception(
        "unhandled exception request_id=%s",
        request_id,
        exc_info=exc,
    )
    inc_unhandled_exceptions()
    return JSONResponse(
        status_code=500,
        content={
            "code": "INTERNAL_ERROR",
            "message": "Internal server error",
            "details": None,
        },
    )


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/me", dependencies=[Depends(require_private_alpha)])
async def current_user_probe(
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict[str, str]:
    """Authenticated identity probe gated behind FF_PRIVATE_ALPHA."""
    return {"user_id": str(user.id)}
