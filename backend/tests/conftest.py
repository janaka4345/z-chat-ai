import os
import uuid
from pathlib import Path
from typing import Literal

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
import sys
import asyncio

from app.main import app
from app.models.graph import Branch, Message, Thread
from app.persistence.graph_repository import GraphRepository
from app.persistence.session import dispose_async_engine, get_async_engine, get_session_factory
from app.settings import get_settings

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


@pytest.fixture(autouse=True)
def _test_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+psycopg://zchat:zchat_dev_password@127.0.0.1:5432/zchat?connect_timeout=3",
    )
    monkeypatch.setenv("APP_SECRET", "0123456789abcdef0123456789abcdef")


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
    except Exception as exc:  # pragma: no cover - env-dependent
        await engine.dispose()
        pytest.skip(f"Database unavailable for integration tests: {exc}")

    command.upgrade(_alembic_config(), "head")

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
    transport = ASGITransport(app=app)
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
