"""OBS-05 golden-path contract tests — four critical API flows with observability."""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import Any
from unittest.mock import patch

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.graph import Message
from app.services.agent_runtime import AgentRuntime, set_agent_runtime
from app.services.context_service import ContextService
from app.services.merge_worker import MergeQueueWorker
from app.services.message_pipeline_service import MessagePipelineService
from tests.conftest import (
    NON_OWNER_USER_ID,
    OWNER_USER_ID,
    FakeLlmStream,
    consume_sse,
    scrape_metric,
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


def _assert_access_log(
    records: list[dict[str, Any]],
    *,
    route_suffix: str,
    outcome: str,
    status_code: int | None = None,
) -> dict[str, Any]:
    matches = [
        record
        for record in records
        if route_suffix in record.get("route", "")
        and record.get("outcome") == outcome
    ]
    if status_code is not None:
        matches = [record for record in matches if record.get("status_code") == status_code]
    assert matches, f"no access log for {route_suffix} outcome={outcome}"
    record = matches[-1]
    assert record["request_id"]
    return record


async def _run_merge_worker_once() -> None:
    worker = MergeQueueWorker(app.state.session_factory)
    async with app.state.session_factory() as session:
        await worker.run_once(session)
        await session.commit()


@pytest.mark.asyncio
async def test_golden_path_happy_flow(
    api_client: AsyncClient,
    db_session: AsyncSession,
    access_log_records: list[dict[str, Any]],
) -> None:
    forks_before = await scrape_metric(api_client, "zchat_forks_attempted_total")
    merges_before = await scrape_metric(api_client, "zchat_merges_queued_total")

    set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream().stream_tokens))

    thread_response = await api_client.post(
        "/api/v1/threads",
        headers=_owner_headers(),
    )
    assert thread_response.status_code == 201
    root_branch_id = thread_response.json()["root_branch"]["id"]

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{root_branch_id}/messages",
        headers=_owner_headers(),
        json={"content": "golden path start"},
    ) as response:
        assert response.status_code == 200
        events = await consume_sse(response)

    done = next(event for event in events if event["type"] == "done")
    assistant_message_id = done["message_id"]

    fork_response = await api_client.post(
        f"/api/v1/branches/{root_branch_id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(assistant_message_id),
            "client_request_id": "golden-path-fork-1",
        },
    )
    assert fork_response.status_code == 201
    child_branch_id = fork_response.json()["branch"]["id"]

    async with api_client.stream(
        "POST",
        f"/api/v1/branches/{child_branch_id}/messages",
        headers=_owner_headers(),
        json={"content": "child exploration"},
    ) as response:
        assert response.status_code == 200
        child_events = await consume_sse(response)
    assert any(event["type"] == "done" for event in child_events)

    merge_response = await api_client.post(
        f"/api/v1/branches/{child_branch_id}/merge",
        headers=_owner_headers(),
        json={"idempotency_key": "golden-path-merge-1"},
    )
    assert merge_response.status_code == 201
    assert merge_response.json()["existing"] is False

    await _run_merge_worker_once()

    merge_blocks = (
        await db_session.execute(
            select(Message).where(
                Message.branch_id == root_branch_id,
                Message.kind == "merge_block",
            )
        )
    ).scalars().all()
    assert len(merge_blocks) == 1

    assert await scrape_metric(api_client, "zchat_forks_attempted_total") - forks_before >= 1
    assert await scrape_metric(api_client, "zchat_merges_queued_total") - merges_before >= 1

    _assert_access_log(
        access_log_records,
        route_suffix=f"/api/v1/branches/{root_branch_id}/fork",
        outcome="success",
        status_code=201,
    )


@pytest.mark.asyncio
async def test_golden_path_summarizer_fallback(
    api_client: AsyncClient,
    db_session: AsyncSession,
    access_log_records: list[dict[str, Any]],
    clear_settings_cache,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CONTEXT_TOKEN_THRESHOLD", "10")
    monkeypatch.setenv("CONTEXT_RECENT_TURNS", "2")
    from app.settings import get_settings

    get_settings.cache_clear()

    fallback_before = await scrape_metric(
        api_client,
        "zchat_summarizer_fallbacks_total",
    )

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

    assert (
        await scrape_metric(api_client, "zchat_summarizer_fallbacks_total")
        - fallback_before
        >= 1
    )

    _assert_access_log(
        access_log_records,
        route_suffix=f"/api/v1/branches/{branch.id}/messages",
        outcome="success",
        status_code=200,
    )


@pytest.mark.asyncio
async def test_golden_path_auth_forbidden(
    api_client: AsyncClient,
    db_session: AsyncSession,
    access_log_records: list[dict[str, Any]],
) -> None:
    _thread, branch, _message = await seed_thread_with_message(db_session)

    with patch("app.auth.authorization.audit_log.warning") as warn_mock:
        response = await api_client.get(
            f"/api/v1/branches/{branch.id}/messages",
            headers=_non_owner_headers(),
        )

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"

    warn_mock.assert_called_once()
    audit_payload = json.loads(warn_mock.call_args.args[0])
    assert audit_payload["request_id"]
    assert audit_payload["attempted_user_id"] == str(NON_OWNER_USER_ID)
    assert audit_payload["owner_id"] == str(OWNER_USER_ID)
    assert audit_payload["resource_type"] == "branch"
    assert audit_payload["resource_id"] == str(branch.id)
    assert audit_payload["outcome"] == "forbidden"

    _assert_access_log(
        access_log_records,
        route_suffix=f"/api/v1/branches/{branch.id}/messages",
        outcome="client_error",
        status_code=403,
    )


@pytest.mark.asyncio
async def test_golden_path_stream_lock(
    api_client: AsyncClient,
    db_session: AsyncSession,
    access_log_records: list[dict[str, Any]],
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    lock_reject_before = await scrape_metric(
        api_client,
        "zchat_forks_rejected_stream_lock_total",
    )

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
            "client_request_id": "golden-path-stream-lock-1",
        },
    )
    assert fork_response.status_code == 409
    body = fork_response.json()
    assert body["code"] == "STREAM_LOCK_ACTIVE"

    assert (
        await scrape_metric(api_client, "zchat_forks_rejected_stream_lock_total")
        - lock_reject_before
        >= 1
    )

    _assert_access_log(
        access_log_records,
        route_suffix=f"/api/v1/branches/{branch.id}/fork",
        outcome="client_error",
        status_code=409,
    )
