from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, Message, Thread
from tests.conftest import OWNER_USER_ID


@pytest.mark.asyncio
async def test_create_thread_empty(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    response = await api_client.post(
        "/api/v1/threads",
        headers={"X-User-Id": str(OWNER_USER_ID)},
    )
    assert response.status_code == 201
    body = response.json()
    thread_id = body["thread"]["id"]
    root_branch_id = body["root_branch"]["id"]

    assert body["thread"]["owner_id"] == str(OWNER_USER_ID)
    assert body["root_branch"]["thread_id"] == thread_id
    assert body["root_branch"]["parent_branch_id"] is None
    assert body["root_branch"]["path"] == "root"

    thread = await db_session.get(Thread, thread_id)
    root_branch = await db_session.get(Branch, root_branch_id)
    assert thread is not None
    assert root_branch is not None
    assert thread.owner_id == OWNER_USER_ID

    message_count = await db_session.scalar(select(func.count()).select_from(Message))
    assert message_count == 0
