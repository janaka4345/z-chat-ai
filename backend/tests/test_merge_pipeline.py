"""Merge enqueue, idempotency, canonical ordering, and merge_block contracts."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, MergeEvent, Message
from app.persistence.graph_repository import GraphRepository
from app.services.merge_service import MergeService
from app.services.merge_worker import MergeQueueWorker
from tests.conftest import NON_OWNER_USER_ID, OWNER_USER_ID, seed_branch_chain


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


async def _seed_parent_child(
    db_session: AsyncSession,
) -> tuple[Branch, Branch]:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    return branches[0], branches[1]


@pytest.mark.asyncio
async def test_merge_appends_block(db_session: AsyncSession) -> None:
    parent, child = await _seed_parent_child(db_session)
    repo = GraphRepository()
    service = MergeService(repo)

    result = await service.request_merge(
        db_session,
        child_branch_id=child.id,
        owner_id=OWNER_USER_ID,
        idempotency_key="merge-block-1",
    )
    await db_session.commit()

    event = await db_session.get(MergeEvent, result.merge_event_id)
    assert event is not None
    await repo.apply_merge_block(db_session, event)
    await db_session.commit()

    blocks = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == parent.id,
                Message.kind == "merge_block",
            )
        )
    ).scalars().all()
    assert len(blocks) == 1
    metadata = blocks[0].metadata_json or {}
    assert metadata["source_branch_id"] == child.id
    assert metadata["source_branch_path"] == str(child.path)
    assert metadata["merge_event_id"] == event.id
    assert metadata["merged_at"]


@pytest.mark.asyncio
async def test_merge_idempotency(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    parent, child = await _seed_parent_child(db_session)
    idempotency_key = "merge-idem-1"
    payload = {"idempotency_key": idempotency_key}

    async def post_merge() -> int:
        response = await api_client.post(
            f"/api/v1/branches/{child.id}/merge",
            headers=_owner_headers(),
            json=payload,
        )
        return response.status_code

    status_codes = await asyncio.gather(post_merge(), post_merge())
    assert sorted(status_codes) == [200, 201]

    replay = await api_client.post(
        f"/api/v1/branches/{child.id}/merge",
        headers=_owner_headers(),
        json=payload,
    )
    assert replay.status_code == 200
    assert replay.json()["existing"] is True

    events = (
        await db_session.execute(
            select(MergeEvent).where(MergeEvent.idempotency_key == idempotency_key)
        )
    ).scalars().all()
    assert len(events) == 1

    repo = GraphRepository()
    await repo.apply_merge_block(db_session, events[0])
    await db_session.commit()

    block_count = await db_session.scalar(
        select(func.count())
        .select_from(Message)
        .where(Message.branch_id == parent.id, Message.kind == "merge_block")
    )
    assert block_count == 1


@pytest.mark.asyncio
async def test_out_of_order_canonical_order(db_session: AsyncSession) -> None:
    parent, child_a = await _seed_parent_child(db_session)
    repo = GraphRepository()
    child_b = await repo.add_child_branch(
        db_session,
        thread_id=child_a.thread_id,
        parent_branch_id=parent.id,
        path=f"{parent.path}.child2",
    )
    await db_session.commit()

    event_early, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child_a.id,
        idempotency_key="order-early",
    )
    event_late, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child_b.id,
        idempotency_key="order-late",
    )
    await db_session.commit()

    await db_session.execute(
        update(MergeEvent)
        .where(MergeEvent.id == event_late.id)
        .values(created_at=datetime.now(UTC) + timedelta(hours=1))
    )
    await db_session.commit()
    db_session.expire_all()

    worker = MergeQueueWorker(session_factory=object(), repository=repo)  # type: ignore[arg-type]
    await worker.run_once(db_session)
    await db_session.commit()
    await worker.run_once(db_session)
    await db_session.commit()

    blocks = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == parent.id, Message.kind == "merge_block")
            .order_by(Message.created_at.asc(), Message.id.asc())
        )
    ).scalars().all()
    assert len(blocks) == 2
    first_meta = blocks[0].metadata_json or {}
    second_meta = blocks[1].metadata_json or {}
    assert first_meta["merge_event_id"] == event_early.id
    assert second_meta["merge_event_id"] == event_late.id


@pytest.mark.asyncio
async def test_merge_stream_lock_on_apply(db_session: AsyncSession) -> None:
    parent, child = await _seed_parent_child(db_session)
    repo = GraphRepository()
    merge_event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child.id,
        idempotency_key="stream-lock-merge",
    )
    parent.is_streaming = True
    parent.stream_started_at = datetime.now(UTC)
    await db_session.commit()

    with pytest.raises(Exception) as exc_info:
        await repo.apply_merge_block(db_session, merge_event)
    assert getattr(exc_info.value, "code", None) == "STREAM_LOCK_ACTIVE"


@pytest.mark.asyncio
async def test_merge_http_non_owner_forbidden(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _parent, child = await _seed_parent_child(db_session)
    response = await api_client.post(
        f"/api/v1/branches/{child.id}/merge",
        headers={"X-User-Id": str(NON_OWNER_USER_ID)},
        json={"idempotency_key": "merge-authz-1"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.asyncio
async def test_admin_dlq_list(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.settings import get_settings

    monkeypatch.setenv("ADMIN_USER_IDS", str(OWNER_USER_ID))
    get_settings.cache_clear()

    parent, child = await _seed_parent_child(db_session)
    repo = GraphRepository()
    merge_event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=parent.id,
        source_branch_id=child.id,
        idempotency_key="dlq-admin-1",
    )
    merge_event.status = "dlq"
    merge_event.attempt_count = 5
    merge_event.last_error = "simulated failure"
    merge_event.dlq_at = datetime.now(UTC)
    await db_session.commit()

    response = await api_client.get(
        "/api/v1/admin/merge-queue/dlq",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    body = response.json()
    assert any(item["id"] == merge_event.id for item in body)
