from __future__ import annotations

import asyncio
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import ForkEvent
from tests.conftest import OWNER_USER_ID, seed_thread_with_message


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


@pytest.mark.asyncio
async def test_fork_assistant_message(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "fork-assistant-1",
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["existing"] is False
    assert body["branch"]["parent_branch_id"] == branch.id


@pytest.mark.asyncio
async def test_fork_records_lineage(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "fork-lineage-1",
        },
    )
    assert response.status_code == 201
    child_branch_id = response.json()["branch"]["id"]

    fork_event = (
        await db_session.execute(
            select(ForkEvent).where(
                ForkEvent.source_branch_id == branch.id,
                ForkEvent.source_message_id == message.id,
                ForkEvent.client_request_id == "fork-lineage-1",
            )
        )
    ).scalar_one()
    assert fork_event.child_branch_id == child_branch_id
    assert fork_event.source_message_id == message.id


@pytest.mark.asyncio
async def test_fork_stream_lock(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    start_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/stream/start",
        headers=_owner_headers(),
    )
    assert start_response.status_code == 200

    fork_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "fork-lock-1",
        },
    )
    assert fork_response.status_code == 409
    body = fork_response.json()
    assert body["code"] == "STREAM_LOCK_ACTIVE"
    assert body["details"]["branch_id"] == branch.id
    assert body["details"]["hint"]


@pytest.mark.asyncio
async def test_concurrent_fork_idempotent(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)
    client_request_id = "concurrent-fork-1"
    payload = {
        "source_message_id": str(message.id),
        "client_request_id": client_request_id,
    }

    async def post_fork() -> int:
        response = await api_client.post(
            f"/api/v1/branches/{branch.id}/fork",
            headers=_owner_headers(),
            json=payload,
        )
        return response.status_code

    status_codes = await asyncio.gather(post_fork(), post_fork())
    assert sorted(status_codes) == [200, 201]

    replay_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json=payload,
    )
    assert replay_response.status_code == 200
    replay_body = replay_response.json()
    assert replay_body["existing"] is True

    fork_events = (
        await db_session.execute(
            select(ForkEvent).where(
                ForkEvent.client_request_id == client_request_id,
            )
        )
    ).scalars().all()
    assert len(fork_events) == 1
    child_branch_id = fork_events[0].child_branch_id
    assert replay_body["branch"]["id"] == child_branch_id


@pytest.mark.asyncio
async def test_fork_user_message_rejected(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(
        db_session,
        role="user",
    )

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "fork-user-reject-1",
        },
    )
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "FORK_TARGET_NOT_FORKABLE"


@pytest.mark.asyncio
async def test_fork_missing_client_request_id(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={"source_message_id": str(message.id)},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
