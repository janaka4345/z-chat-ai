"""Merge queue worker retry, DLQ, and canonical per-parent ordering."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import MergeEvent, Message
from app.persistence.graph_repository import GraphRepository
from app.services.merge_worker import MergeQueueWorker
from app.settings import get_settings
from tests.conftest import seed_branch_chain


@pytest.fixture
def merge_settings(clear_settings_cache, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("MERGE_MAX_ATTEMPTS", "3")
    monkeypatch.setenv("MERGE_RETRY_BASE_SECONDS", "10")
    get_settings.cache_clear()
    yield get_settings()
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_retry_to_dlq(
    db_session: AsyncSession,
    merge_settings,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child = branches[0], branches[1]
    repo = GraphRepository()
    merge_event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child.id,
        idempotency_key="retry-dlq-1",
    )
    await db_session.commit()

    fail_count = 0

    async def failing_apply(session, event: MergeEvent) -> None:
        nonlocal fail_count
        fail_count += 1
        raise RuntimeError("apply failed")

    worker = MergeQueueWorker(
        session_factory=object(),  # type: ignore[arg-type]
        repository=repo,
        settings=merge_settings,
        apply_fn=failing_apply,
    )

    for _ in range(3):
        merge_event.next_retry_at = datetime.now(UTC) - timedelta(seconds=1)
        await db_session.commit()
        await worker.run_once(db_session)
        await db_session.commit()
        await db_session.refresh(merge_event)

    assert merge_event.status == "dlq"
    assert merge_event.dlq_at is not None
    assert merge_event.attempt_count == 3
    assert merge_event.last_error == "apply failed"

    block_count = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == parent.id,
                Message.kind == "merge_block",
            )
        )
    ).scalars().all()
    assert len(block_count) == 0


@pytest.mark.asyncio
async def test_retry_succeeds_before_dlq(
    db_session: AsyncSession,
    merge_settings,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child = branches[0], branches[1]
    repo = GraphRepository()
    merge_event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child.id,
        idempotency_key="retry-success-1",
    )
    await db_session.commit()

    attempts = 0

    async def flaky_apply(session, event: MergeEvent) -> None:
        nonlocal attempts
        attempts += 1
        if attempts < 2:
            raise RuntimeError("transient")
        await repo.apply_merge_block(session, event)

    worker = MergeQueueWorker(
        session_factory=object(),  # type: ignore[arg-type]
        repository=repo,
        settings=merge_settings,
        apply_fn=flaky_apply,
    )

    await worker.run_once(db_session)
    await db_session.commit()
    await db_session.refresh(merge_event)
    assert merge_event.status == "pending"
    assert merge_event.attempt_count == 1
    assert merge_event.next_retry_at is not None

    merge_event.next_retry_at = datetime.now(UTC) - timedelta(seconds=1)
    await db_session.commit()

    await worker.run_once(db_session)
    await db_session.commit()
    await db_session.refresh(merge_event)
    assert merge_event.status == "succeeded"

    blocks = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == parent.id,
                Message.kind == "merge_block",
            )
        )
    ).scalars().all()
    assert len(blocks) == 1

    merge_event.next_retry_at = datetime.now(UTC) - timedelta(seconds=1)
    await worker.run_once(db_session)
    await db_session.commit()
    blocks_after = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == parent.id,
                Message.kind == "merge_block",
            )
        )
    ).scalars().all()
    assert len(blocks_after) == 1


@pytest.mark.asyncio
async def test_worker_canonical_order_per_parent(
    db_session: AsyncSession,
    merge_settings,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child_a = branches[0], branches[1]
    repo = GraphRepository()
    child_b = await repo.add_child_branch(
        db_session,
        thread_id=child_a.thread_id,
        parent_branch_id=parent.id,
        path=f"{parent.path}.child2",
    )
    await db_session.commit()

    event_late, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child_b.id,
        idempotency_key="worker-order-late",
    )
    event_early, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child_a.id,
        idempotency_key="worker-order-early",
    )
    await db_session.commit()

    base = datetime.now(UTC)
    await db_session.execute(
        update(MergeEvent)
        .where(MergeEvent.id == event_early.id)
        .values(created_at=base, next_retry_at=base)
    )
    await db_session.execute(
        update(MergeEvent)
        .where(MergeEvent.id == event_late.id)
        .values(
            created_at=base + timedelta(seconds=120),
            next_retry_at=base,
        )
    )
    await db_session.commit()

    worker = MergeQueueWorker(
        session_factory=object(),  # type: ignore[arg-type]
        repository=repo,
        settings=merge_settings,
    )

    await worker.run_once(db_session)
    await db_session.commit()

    blocks = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == parent.id, Message.kind == "merge_block")
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    assert len(blocks) == 1
    assert (blocks[0].metadata_json or {})["merge_event_id"] == event_early.id

    await db_session.refresh(event_early)
    assert event_early.status == "succeeded"

    await worker.run_once(db_session)
    await db_session.commit()

    blocks = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == parent.id, Message.kind == "merge_block")
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    assert len(blocks) == 2
    assert (blocks[0].metadata_json or {})["merge_event_id"] == event_early.id
    assert (blocks[1].metadata_json or {})["merge_event_id"] == event_late.id


@pytest.mark.asyncio
async def test_backoff_formula(
    db_session: AsyncSession,
    merge_settings,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child = branches[0], branches[1]
    repo = GraphRepository()
    merge_event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child.id,
        idempotency_key="backoff-1",
    )
    await db_session.commit()

    before = datetime.now(UTC)

    async def failing_apply(session, event: MergeEvent) -> None:
        raise RuntimeError("nope")

    worker = MergeQueueWorker(
        session_factory=object(),  # type: ignore[arg-type]
        repository=repo,
        settings=merge_settings,
        apply_fn=failing_apply,
    )
    await worker.run_once(db_session)
    await db_session.commit()
    await db_session.refresh(merge_event)

    assert merge_event.attempt_count == 1
    assert merge_event.next_retry_at is not None
    delta = merge_event.next_retry_at - before
    assert 9 <= delta.total_seconds() <= 12
