"""Streaming SSE pipeline — POST /branches/{id}/messages."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator, Iterator
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, Message
from app.services.agent_runtime import AgentRuntime, set_agent_runtime
from app.services.context_service import ContextService
from app.services.message_pipeline_service import MessagePipelineService
from tests.conftest import (
    NON_OWNER_USER_ID,
    OWNER_USER_ID,
    FakeLlmStream,
    consume_sse,
    seed_thread_with_message,
)


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


def _non_owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(NON_OWNER_USER_ID)}


@pytest.fixture(autouse=True)
def _reset_agent_runtime() -> Iterator[None]:
    set_agent_runtime(None)
    yield
    set_agent_runtime(None)


@pytest.mark.asyncio
async def test_message_stream_sse(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, _message = await seed_thread_with_message(db_session)
    set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream().stream_tokens))

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{branch.id}/messages",
        headers=_owner_headers(),
        json={"content": "Hello pipeline"},
    ) as response:
        assert response.status_code == 200
        assert "text/event-stream" in response.headers.get("content-type", "")
        events = await consume_sse(response)

    token_events = [event for event in events if event.get("type") == "token"]
    done_events = [event for event in events if event.get("type") == "done"]
    assert token_events
    assert len(done_events) == 1

    assistant_rows = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == branch.id,
                Message.role == "assistant",
            )
        )
    ).scalars().all()
    assert any(row.content and "world" in row.content for row in assistant_rows)


@pytest.mark.asyncio
async def test_sse_event_format(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, _message = await seed_thread_with_message(db_session)
    set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream(["Hi"]).stream_tokens))

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{branch.id}/messages",
        headers=_owner_headers(),
        json={"content": "format check"},
    ) as response:
        events = await consume_sse(response)

    for event in events:
        assert event["type"] in ("token", "done")
        if event["type"] == "token":
            assert isinstance(event["delta"], str)
        else:
            assert "message_id" in event


@pytest.mark.asyncio
async def test_summarizer_fallback_warning(
    api_client: AsyncClient,
    db_session: AsyncSession,
    clear_settings_cache,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CONTEXT_TOKEN_THRESHOLD", "10")
    monkeypatch.setenv("CONTEXT_RECENT_TURNS", "2")
    from app.settings import get_settings

    get_settings.cache_clear()
    _thread, branch, _message = await seed_thread_with_message(db_session)

    for index in range(6):
        db_session.add(
            Message(
                branch_id=branch.id,
                role="user",
                content=f"history {index} " + ("z" * 40),
            )
        )
    await db_session.commit()

    async def failing_summarize(_text: str) -> str:
        raise RuntimeError("summarizer down")

    runtime = AgentRuntime(stream_fn=FakeLlmStream(["ok"]).stream_tokens)
    set_agent_runtime(runtime)
    context_service = ContextService(
        summarize_fn=failing_summarize,
        settings=get_settings(),
    )

    import app.api.branches as branches_api

    original_pipeline_ctor = branches_api.MessagePipelineService

    class _TestPipeline(MessagePipelineService):
        def __init__(self, **kwargs: Any) -> None:
            super().__init__(
                agent_runtime=runtime,
                context_service=context_service,
                **kwargs,
            )

    branches_api.MessagePipelineService = _TestPipeline  # type: ignore[misc]

    try:
        async with api_client.stream(
            "POST",
            f"/api/v1/branches/{branch.id}/messages",
            headers=_owner_headers(),
            json={"content": "trigger fallback"},
        ) as response:
            events = await consume_sse(response)
    finally:
        branches_api.MessagePipelineService = original_pipeline_ctor  # type: ignore[misc]

    done = next(event for event in events if event["type"] == "done")
    assert done.get("warning") == {"kind": "summarizer_fallback"}

    assistant = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == branch.id, Message.role == "assistant")
            .order_by(Message.created_at.desc())
        )
    ).scalars().first()
    assert assistant is not None
    assert assistant.metadata_json is not None
    assert assistant.metadata_json.get("warning") == {
        "kind": "summarizer_fallback",
    }


@pytest.mark.asyncio
async def test_lock_released_after_persist(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)
    set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream().stream_tokens))

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{branch.id}/messages",
        headers=_owner_headers(),
        json={"content": "lock ordering"},
    ) as response:
        await consume_sse(response)

    refreshed_branch = await db_session.get(Branch, branch.id)
    assert refreshed_branch is not None
    assert refreshed_branch.is_streaming is False

    fork_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "after-stream-fork",
        },
    )
    assert fork_response.status_code == 201


@pytest.mark.asyncio
async def test_mid_stream_failure_persists_partial(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    class FailingStream:
        async def stream_tokens(
            self,
            messages: list[Any],
        ) -> AsyncIterator[str]:
            yield "part"
            raise RuntimeError("mid-stream failure")

    set_agent_runtime(AgentRuntime(stream_fn=FailingStream().stream_tokens))

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{branch.id}/messages",
        headers=_owner_headers(),
        json={"content": "fail mid stream"},
    ) as response:
        events = await consume_sse(response)

    token_events = [event for event in events if event["type"] == "token"]
    done = next(event for event in events if event["type"] == "done")
    assert token_events
    assert done.get("error", {}).get("kind") == "stream_interrupted"

    assistant = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == branch.id, Message.role == "assistant")
            .order_by(Message.created_at.desc())
        )
    ).scalars().first()
    assert assistant is not None
    assert assistant.content == "part"
    assert assistant.metadata_json is not None
    assert assistant.metadata_json.get("error", {}).get("kind") == "stream_interrupted"

    refreshed_branch = await db_session.get(Branch, branch.id)
    assert refreshed_branch is not None
    assert refreshed_branch.is_streaming is False

    fork_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "after-partial-stream",
        },
    )
    assert fork_response.status_code == 201


@pytest.mark.asyncio
async def test_messages_non_owner_forbidden(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, _message = await seed_thread_with_message(db_session)
    set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream().stream_tokens))

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/messages",
        headers=_non_owner_headers(),
        json={"content": "should fail"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"
