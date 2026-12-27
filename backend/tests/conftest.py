import asyncio
import json
import logging
import os
import sys
import uuid
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from typing import Any, Literal

import pytest
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from alembic import command
from app.main import app
from app.models.graph import Branch, Message, Thread
from app.observability.logging import configure_observability_logging
from app.persistence.graph_repository import GraphRepository
from app.persistence.session import dispose_async_engine, get_async_engine, get_session_factory
from app.settings import get_settings

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


TEST_APP_SECRET = "0123456789abcdef0123456789abcdef"


@pytest.fixture(autouse=True)
def _test_env(monkeypatch: pytest.MonkeyPatch, request: pytest.FixtureRequest) -> None:
    postgres_port = os.environ.get("POSTGRES_PORT", "5432")
    test_db_url = os.environ.get(
        "TEST_DATABASE_URL",
        f"postgresql+psycopg://zchat:zchat_dev_password@127.0.0.1:{postgres_port}/zchat?connect_timeout=3",
    )
    monkeypatch.setenv("DATABASE_URL", test_db_url)
    monkeypatch.setenv("APP_SECRET", TEST_APP_SECRET)
    # Disable rate limiting by default for integration tests; test_cors_and_rate_limit.py enables it.
    if request.module.__name__ != "tests.test_cors_and_rate_limit":
        monkeypatch.setenv("RATE_LIMIT_ENABLED", "0")
    # Default alpha on for integration suites; test_feature_flag.py controls its own toggle.
    if request.module.__name__ != "tests.test_feature_flag":
        monkeypatch.setenv("FF_PRIVATE_ALPHA", "1")
        get_settings.cache_clear()


@pytest.fixture(autouse=True)
def _restore_observability_logging() -> None:
    configure_observability_logging()


def _alembic_config() -> Config:
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    return config


@pytest.fixture
async def db_session() -> AsyncSession:
    database_url = os.environ["DATABASE_URL"]
    async_url = database_url.replace(
        "postgresql+psycopg://", "postgresql+psycopg_async://", 1
    )
    engine = create_async_engine(async_url, pool_pre_ping=True)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001  # pragma: no cover - env-dependent
        await engine.dispose()
        pytest.skip(f"Database unavailable for integration tests: {exc}")

    command.upgrade(_alembic_config(), "head")
    configure_observability_logging()

    async with session_factory() as session:
        async with session.begin():
            await session.execute(
                text(
                    "TRUNCATE TABLE fork_events, messages, edges, merge_events, "
                    "branches, threads RESTART IDENTITY CASCADE"
                )
            )
        yield session

    await engine.dispose()


OWNER_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000010")
NON_OWNER_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000020")


@pytest.fixture
def clear_settings_cache() -> None:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
async def api_client(clear_settings_cache) -> AsyncClient:
    app.state.async_engine = get_async_engine()
    app.state.session_factory = get_session_factory()
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    await dispose_async_engine()


async def seed_thread_with_message(
    db_session: AsyncSession,
    *,
    owner_id: uuid.UUID = OWNER_USER_ID,
    role: Literal["assistant", "user", "system"] = "assistant",
) -> tuple[Thread, Branch, Message]:
    repo = GraphRepository()
    thread, root_branch = await repo.create_thread_with_root_branch(
        db_session,
        owner_id=owner_id,
    )
    message = Message(
        branch_id=root_branch.id,
        role=role,
        content="seed message",
    )
    db_session.add(message)
    await db_session.commit()
    await db_session.refresh(message)
    await db_session.refresh(root_branch)
    await db_session.refresh(thread)
    return thread, root_branch, message


def parse_prometheus_counter(text: str, name: str) -> float:
    """Return the latest sample value for a Prometheus counter (0.0 if absent)."""
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) >= 2 and parts[0] == name:
            return float(parts[1])
    return 0.0


async def scrape_metric(api_client: AsyncClient, name: str) -> float:
    """Scrape GET /metrics/ and return the current value for a zchat_* counter."""
    response = await api_client.get("/metrics/")
    assert response.status_code == 200
    return parse_prometheus_counter(response.text, name)


@pytest.fixture
def access_log_records() -> Iterator[list[dict[str, Any]]]:
    """Capture structured JSON access log lines emitted during a test.

    Assert deltas via before/after lengths or filter by route/outcome — not
    absolute counter values (see scrape_metric for metrics deltas).
    """
    from app.observability.logging import access_log

    records: list[dict[str, Any]] = []

    class _AccessCapture(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            records.append(json.loads(record.getMessage()))

    handler = _AccessCapture()
    access_log.addHandler(handler)
    try:
        yield records
    finally:
        access_log.removeHandler(handler)


async def consume_sse(response: Any) -> list[dict[str, Any]]:
    """Parse SSE ``data: {...}\\n\\n`` payloads from an httpx streaming response."""
    events: list[dict[str, Any]] = []
    buffer = ""
    async for chunk in response.aiter_text():
        buffer += chunk
        while "\n\n" in buffer:
            block, buffer = buffer.split("\n\n", 1)
            for line in block.split("\n"):
                if line.startswith("data: "):
                    events.append(json.loads(line[6:]))
    return events


class FakeLlmStream:
    """Deterministic token stream for tests; records last prompt messages."""

    def __init__(self, tokens: list[str] | None = None) -> None:
        self.tokens = tokens or ["Hello", " ", "world"]
        self.last_messages: list[Any] | None = None

    async def stream_tokens(self, messages: list[Any]) -> AsyncIterator[str]:
        self.last_messages = list(messages)
        for token in self.tokens:
            yield token


async def seed_branch_chain(
    db_session: AsyncSession,
    *,
    owner_id: uuid.UUID = OWNER_USER_ID,
    depth: int = 2,
) -> tuple[Thread, list[Branch], list[Message]]:
    """Create a linear parent→child branch chain with one message per branch."""
    if depth < 1:
        raise ValueError("depth must be >= 1")

    repo = GraphRepository()
    thread, root_branch = await repo.create_thread_with_root_branch(
        db_session,
        owner_id=owner_id,
    )
    branches: list[Branch] = [root_branch]
    messages: list[Message] = []

    root_message = Message(
        branch_id=root_branch.id,
        role="assistant",
        content="root branch message",
    )
    db_session.add(root_message)
    await db_session.commit()
    await db_session.refresh(root_message)
    messages.append(root_message)

    path_segments = ["root"]
    parent = root_branch
    for index in range(1, depth):
        path_segments.append(chr(ord("a") + index - 1))
        child = await repo.add_child_branch(
            db_session,
            thread_id=thread.id,
            parent_branch_id=parent.id,
            path=".".join(path_segments),
        )
        child_message = Message(
            branch_id=child.id,
            role="assistant",
            content=f"branch depth {index} message",
        )
        db_session.add(child_message)
        await db_session.commit()
        await db_session.refresh(child)
        await db_session.refresh(child_message)
        branches.append(child)
        messages.append(child_message)
        parent = child

    await db_session.refresh(thread)
    return thread, branches, messages
