"""Read routes: thread list, branch messages, merge-event status."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import MergeEvent
from app.persistence.graph_repository import GraphRepository
from app.services.merge_service import MergeService
from tests.conftest import (
    NON_OWNER_USER_ID,
    OWNER_USER_ID,
    seed_branch_chain,
    seed_thread_with_message,
)


def _owner_headers(user_id=OWNER_USER_ID) -> dict[str, str]:
    return {"X-User-Id": str(user_id)}


def _non_owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(NON_OWNER_USER_ID)}


@pytest.mark.asyncio
async def test_list_threads_returns_only_owner_threads(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    owner_thread, _, _ = await seed_thread_with_message(db_session)
    other_thread, _, _ = await seed_thread_with_message(
        db_session,
        owner_id=NON_OWNER_USER_ID,
    )

    response = await api_client.get(
        "/api/v1/threads",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    thread_ids = {item["id"] for item in response.json()}
    assert str(owner_thread.id) in thread_ids
    assert str(other_thread.id) not in thread_ids


@pytest.mark.asyncio
async def test_non_owner_forbidden_on_branch_messages(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, _message = await seed_thread_with_message(db_session)

    with patch("app.auth.authorization.audit_log.warning") as warn_mock:
        response = await api_client.get(
            f"/api/v1/branches/{branch.id}/messages",
            headers=_non_owner_headers(),
        )

    assert response.status_code == 403
    body = response.json()
    assert body["code"] == "FORBIDDEN"
    warn_mock.assert_called_once()
    payload = json.loads(warn_mock.call_args.args[0])
    assert payload["outcome"] == "forbidden"
    assert payload["resource_type"] == "branch"


@pytest.mark.asyncio
async def test_list_branches_includes_fork_source_message_id(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    thread, branch, message = await seed_thread_with_message(db_session)

    fork_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "read-route-fork-lineage",
        },
    )
    assert fork_response.status_code == 201
    child_branch_id = fork_response.json()["branch"]["id"]

    response = await api_client.get(
        f"/api/v1/threads/{thread.id}/branches",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    branches = response.json()
    by_id = {item["id"]: item for item in branches}

    assert by_id[branch.id]["fork_source_message_id"] is None
    assert by_id[child_branch_id]["fork_source_message_id"] == str(message.id)
    for item in branches:
        assert item["pos_x"] is None
        assert item["pos_y"] is None
        assert item["width"] is None
        assert item["height"] is None


@pytest.mark.asyncio
async def test_branch_messages_include_merge_block(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child = branches[0], branches[1]
    repo = GraphRepository()
    service = MergeService(repo)

    result = await service.request_merge(
        db_session,
        child_branch_id=child.id,
        owner_id=OWNER_USER_ID,
        idempotency_key="read-route-merge-block",
    )
    await db_session.commit()

    event = await db_session.get(MergeEvent, result.merge_event_id)
    assert event is not None
    await repo.apply_merge_block(db_session, event)
    await db_session.commit()

    response = await api_client.get(
        f"/api/v1/branches/{parent.id}/messages",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    messages = response.json()
    merge_blocks = [m for m in messages if m["kind"] == "merge_block"]
    assert len(merge_blocks) == 1
    assert merge_blocks[0]["metadata_json"]["merge_event_id"] == event.id


@pytest.mark.asyncio
async def test_get_merge_event_returns_poll_fields(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    child = branches[1]
    repo = GraphRepository()
    service = MergeService(repo)

    result = await service.request_merge(
        db_session,
        child_branch_id=child.id,
        owner_id=OWNER_USER_ID,
        idempotency_key="read-route-merge-poll",
    )
    await db_session.commit()

    response = await api_client.get(
        f"/api/v1/merge-events/{result.merge_event_id}",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "pending"
    assert body["attempt_count"] == 0
    assert "next_retry_at" in body


@pytest.mark.asyncio
async def test_non_owner_forbidden_on_merge_event_get(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    child = branches[1]
    repo = GraphRepository()
    service = MergeService(repo)

    result = await service.request_merge(
        db_session,
        child_branch_id=child.id,
        owner_id=OWNER_USER_ID,
        idempotency_key="read-route-merge-authz",
    )
    await db_session.commit()

    response = await api_client.get(
        f"/api/v1/merge-events/{result.merge_event_id}",
        headers=_non_owner_headers(),
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_message_cursor_pagination_empty_after_anchor(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    response = await api_client.get(
        f"/api/v1/branches/{branch.id}/messages",
        headers=_owner_headers(),
        params={
            "after_created_at": message.created_at.isoformat(),
            "after_id": str(message.id),
            "limit": 50,
        },
    )
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_thread_cursor_pagination_empty_after_anchor(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    thread, _, _ = await seed_thread_with_message(db_session)

    response = await api_client.get(
        "/api/v1/threads",
        headers=_owner_headers(),
        params={
            "after_created_at": thread.created_at.isoformat(),
            "after_id": str(thread.id),
            "limit": 50,
        },
    )
    assert response.status_code == 200
    assert response.json() == []
