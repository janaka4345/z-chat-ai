"""Streaming SSE pipeline — POST /branches/{id}/messages."""

from __future__ import annotations

import asyncio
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


@pytest.mark.asyncio
async def test_concurrent_streaming_across_sibling_branches(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, root_branch, seed_message = await seed_thread_with_message(db_session)

    fork_a_resp = await api_client.post(
        f"/api/v1/branches/{root_branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(seed_message.id),
            "client_request_id": "concurrent-stream-fork-a",
        },
    )
    fork_b_resp = await api_client.post(
        f"/api/v1/branches/{root_branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(seed_message.id),
            "client_request_id": "concurrent-stream-fork-b",
        },
    )
    assert fork_a_resp.status_code == 201
    assert fork_b_resp.status_code == 201
    branch_a_id = fork_a_resp.json()["branch"]["id"]
    branch_b_id = fork_b_resp.json()["branch"]["id"]

    a_started = asyncio.Event()
    b_started = asyncio.Event()

    async def barrier_stream(messages: list[Any]) -> AsyncIterator[str]:
        last_content = str(messages[-1]["content"])
        if last_content == "prompt-a":
            yield "alpha-"
            a_started.set()
            await asyncio.wait_for(b_started.wait(), timeout=5.0)
            yield "done-a"
        elif last_content == "prompt-b":
            yield "beta-"
            b_started.set()
            await asyncio.wait_for(a_started.wait(), timeout=5.0)
            yield "done-b"
        else:
            yield "unexpected"

    set_agent_runtime(AgentRuntime(stream_fn=barrier_stream))

    async def run_stream(branch_id: int, prompt: str) -> list[dict[str, Any]]:
        async with api_client.stream(
            "POST",
            f"/api/v1/branches/{branch_id}/messages",
            headers=_owner_headers(),
            json={"content": prompt},
        ) as response:
            assert response.status_code == 200
            return await consume_sse(response)

    events_a, events_b = await asyncio.gather(
        run_stream(branch_a_id, "prompt-a"),
        run_stream(branch_b_id, "prompt-b"),
    )

    tokens_a = "".join(e["delta"] for e in events_a if e["type"] == "token")
    tokens_b = "".join(e["delta"] for e in events_b if e["type"] == "token")
    assert tokens_a == "alpha-done-a"
    assert tokens_b == "beta-done-b"
    assert sum(1 for e in events_a if e["type"] == "done") == 1
    assert sum(1 for e in events_b if e["type"] == "done") == 1

    db_session.expire_all()
    branch_a = await db_session.get(Branch, branch_a_id)
    branch_b = await db_session.get(Branch, branch_b_id)
    assert branch_a is not None and branch_a.is_streaming is False
    assert branch_b is not None and branch_b.is_streaming is False

    msgs_a = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == branch_a_id)
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    msgs_b = (
        await db_session.execute(
            select(Message)
            .where(Message.branch_id == branch_b_id)
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()

    assert [(m.role, m.content) for m in msgs_a] == [
        ("user", "prompt-a"),
        ("assistant", "alpha-done-a"),
    ]
    assert [(m.role, m.content) for m in msgs_b] == [
        ("user", "prompt-b"),
        ("assistant", "beta-done-b"),
    ]


@pytest.mark.asyncio
async def test_per_branch_stream_lock_and_fork_isolation_across_siblings(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, root_branch, seed_message = await seed_thread_with_message(db_session)

    fork_a_resp = await api_client.post(
        f"/api/v1/branches/{root_branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(seed_message.id),
            "client_request_id": "iso-fork-a",
        },
    )
    fork_b_resp = await api_client.post(
        f"/api/v1/branches/{root_branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(seed_message.id),
            "client_request_id": "iso-fork-b",
        },
    )
    branch_a_id = fork_a_resp.json()["branch"]["id"]
    branch_b_id = fork_b_resp.json()["branch"]["id"]

    msg_a = Message(branch_id=branch_a_id, role="assistant", content="branch a reply")
    msg_b = Message(branch_id=branch_b_id, role="assistant", content="branch b reply")
    db_session.add_all([msg_a, msg_b])
    await db_session.commit()

    a_in_flight = asyncio.Event()
    release_a = asyncio.Event()

    async def gated_stream(messages: list[Any]) -> AsyncIterator[str]:
        last_content = str(messages[-1]["content"])
        if last_content == "hold-a":
            yield "chunk-a"
            a_in_flight.set()
            await asyncio.wait_for(release_a.wait(), timeout=5.0)
            yield "-end"
        else:
            yield "reply-b"

    set_agent_runtime(AgentRuntime(stream_fn=gated_stream))

    async def stream_branch_a() -> list[dict[str, Any]]:
        async with api_client.stream(
            "POST",
            f"/api/v1/branches/{branch_a_id}/messages",
            headers=_owner_headers(),
            json={"content": "hold-a"},
        ) as response:
            assert response.status_code == 200
            return await consume_sse(response)

    task_a = asyncio.create_task(stream_branch_a())
    try:
        await asyncio.wait_for(a_in_flight.wait(), timeout=5.0)

        # Duplicate send on streaming branch A is rejected with 409
        dup_send = await api_client.post(
            f"/api/v1/branches/{branch_a_id}/messages",
            headers=_owner_headers(),
            json={"content": "duplicate-a"},
        )
        assert dup_send.status_code == 409
        assert dup_send.json()["code"] == "STREAM_LOCK_ACTIVE"

        # Forking streaming branch A is rejected with 409
        fork_a_locked = await api_client.post(
            f"/api/v1/branches/{branch_a_id}/fork",
            headers=_owner_headers(),
            json={
                "source_message_id": str(msg_a.id),
                "client_request_id": "fork-a-while-streaming",
            },
        )
        assert fork_a_locked.status_code == 409
        assert fork_a_locked.json()["code"] == "STREAM_LOCK_ACTIVE"

        # Non-streaming sibling branch B remains forkable
        fork_b_ok = await api_client.post(
            f"/api/v1/branches/{branch_b_id}/fork",
            headers=_owner_headers(),
            json={
                "source_message_id": str(msg_b.id),
                "client_request_id": "fork-b-while-a-streaming",
            },
        )
        assert fork_b_ok.status_code == 201

        # Non-streaming sibling branch B remains sendable
        async with api_client.stream(
            "POST",
            f"/api/v1/branches/{branch_b_id}/messages",
            headers=_owner_headers(),
            json={"content": "quick-b"},
        ) as resp_b:
            assert resp_b.status_code == 200
            events_b = await consume_sse(resp_b)
        assert "".join(e["delta"] for e in events_b if e["type"] == "token") == "reply-b"
    finally:
        release_a.set()

    events_a = await task_a
    assert "".join(e["delta"] for e in events_a if e["type"] == "token") == "chunk-a-end"

    # Once branch A finishes, its fork lock is released
    fork_a_after = await api_client.post(
        f"/api/v1/branches/{branch_a_id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(msg_a.id),
            "client_request_id": "fork-a-after-stream",
        },
    )
    assert fork_a_after.status_code == 201
