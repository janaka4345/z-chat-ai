from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import AsyncSession

from app.persistence.graph_repository import GraphRepository
from app.persistence.session import get_session_factory
from app.settings import get_settings
from app.worker import build_parser
from tests.conftest import OWNER_USER_ID, TEST_APP_SECRET, seed_branch_chain


def test_worker_cli_parser_defaults_and_flags() -> None:
    parser = build_parser()
    defaults = parser.parse_args([])
    assert defaults.poll_interval == 1.0
    assert defaults.once is False

    parsed = parser.parse_args(["--poll-interval", "2.5", "--once"])
    assert parsed.poll_interval == 2.5
    assert parsed.once is True


async def test_fetch_head_due_merge_compiles_for_update_skip_locked() -> None:
    captured_sql: list[str] = []

    class _RecordingSession:
        async def execute(self, stmt: Any) -> Any:
            compiled = str(stmt.compile(dialect=postgresql.dialect()))
            captured_sql.append(compiled)

            class _Result:
                def scalar_one_or_none(self) -> None:
                    return None

            return _Result()

    repo = GraphRepository()
    result = await repo.fetch_head_due_merge_for_parent(
        _RecordingSession(),  # type: ignore[arg-type]
        parent_branch_id=1,
        now=datetime.now(UTC),
    )
    assert result is None
    assert len(captured_sql) == 1
    assert "FOR UPDATE SKIP LOCKED" in captured_sql[0]


async def test_internal_tick_auth_rejects_missing_and_wrong_secret(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CRON_SECRET", "super-secret-cron-token")
    get_settings.cache_clear()

    missing = await api_client.post("/api/v1/internal/merge-queue/tick")
    assert missing.status_code == 401

    wrong = await api_client.post(
        "/api/v1/internal/merge-queue/tick",
        headers={"Authorization": "Bearer wrong-token"},
    )
    assert wrong.status_code == 403


async def test_internal_tick_processes_due_merge_with_cron_secret_and_app_secret_fallback(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="cron-tick-1",
    )
    await db_session.commit()

    # 1. Authenticate via explicit CRON_SECRET
    monkeypatch.setenv("CRON_SECRET", "explicit-cron-secret")
    get_settings.cache_clear()

    resp = await api_client.post(
        "/api/v1/internal/merge-queue/tick",
        headers={"Authorization": "Bearer explicit-cron-secret"},
    )
    assert resp.status_code == 200
    assert resp.json() == {"processed": 1}

    await db_session.refresh(event)
    assert event.status == "succeeded"

    # 2. Fall back to APP_SECRET when CRON_SECRET is unset
    monkeypatch.delenv("CRON_SECRET", raising=False)
    get_settings.cache_clear()

    resp_fallback = await api_client.post(
        "/api/v1/internal/merge-queue/tick",
        headers={"Authorization": f"Bearer {TEST_APP_SECRET}"},
    )
    assert resp_fallback.status_code == 200
    assert resp_fallback.json() == {"processed": 0}


async def test_internal_tick_accepts_get_for_vercel_cron_with_auth(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="cron-tick-get-1",
    )
    await db_session.commit()

    monkeypatch.setenv("CRON_SECRET", "vercel-cron-secret")
    get_settings.cache_clear()

    missing = await api_client.get("/api/v1/internal/merge-queue/tick")
    assert missing.status_code == 401

    wrong = await api_client.get(
        "/api/v1/internal/merge-queue/tick",
        headers={"Authorization": "Bearer wrong-token"},
    )
    assert wrong.status_code == 403

    resp = await api_client.get(
        "/api/v1/internal/merge-queue/tick",
        headers={"Authorization": "Bearer vercel-cron-secret"},
    )
    assert resp.status_code == 200
    assert resp.json() == {"processed": 1}

    await db_session.refresh(event)
    assert event.status == "succeeded"


async def test_skip_locked_prevents_concurrent_claim_of_same_merge_event(
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="skip-locked-1",
    )
    await db_session.commit()

    factory = get_session_factory()
    now = datetime.now(UTC)

    async with factory() as s1, factory() as s2, s1.begin():
        claimed_1 = await repo.fetch_head_due_merge_for_parent(
            s1,
            parent_branch_id=branches[0].id,
            now=now,
        )
        assert claimed_1 is not None
        assert claimed_1.id == event.id

        async with s2.begin():
            claimed_2 = await repo.fetch_head_due_merge_for_parent(
                s2,
                parent_branch_id=branches[0].id,
                now=now,
            )
            assert claimed_2 is None
