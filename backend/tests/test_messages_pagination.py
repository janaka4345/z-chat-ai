from __future__ import annotations

from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Message
from app.persistence.graph_repository import GraphRepository
from tests.conftest import OWNER_USER_ID


async def test_list_branch_messages_supports_desc_order_and_before_cursor(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _thread, branch = await repo.create_thread_with_root_branch(
        db_session, owner_id=OWNER_USER_ID
    )
    base = datetime(2026, 1, 1, 0, 0, 0, tzinfo=UTC)
    created: list[Message] = []
    for i in range(5):
        msg = Message(
            branch_id=branch.id,
            role="user" if i % 2 == 0 else "assistant",
            content=f"msg-{i}",
            created_at=base + timedelta(seconds=i),
        )
        db_session.add(msg)
        created.append(msg)
    await db_session.commit()
    for msg in created:
        await db_session.refresh(msg)

    headers = {"X-User-Id": str(OWNER_USER_ID)}
    page1_resp = await api_client.get(
        f"/api/v1/branches/{branch.id}/messages",
        headers=headers,
        params={"limit": 2, "order": "desc"},
    )
    assert page1_resp.status_code == 200
    page1 = page1_resp.json()
    assert [m["content"] for m in page1] == ["msg-4", "msg-3"]

    oldest = page1[-1]
    page2_resp = await api_client.get(
        f"/api/v1/branches/{branch.id}/messages",
        headers=headers,
        params={
            "limit": 2,
            "order": "desc",
            "before_created_at": oldest["created_at"],
            "before_id": oldest["id"],
        },
    )
    assert page2_resp.status_code == 200
    page2 = page2_resp.json()
    assert [m["content"] for m in page2] == ["msg-2", "msg-1"]
