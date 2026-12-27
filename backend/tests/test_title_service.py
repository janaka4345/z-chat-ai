from __future__ import annotations

import asyncio
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.models.graph import Branch, Thread
from app.services.agent_runtime import AgentRuntime
from app.services.title_service import (
    TitleService,
    build_fallback_title,
    sanitize_title,
)


def _make_fake_session(
    *,
    branch: SimpleNamespace | None,
    thread: SimpleNamespace | None,
) -> SimpleNamespace:
    async def fake_get(model: object, pk: object) -> object:
        if model is Branch and branch is not None and pk == branch.id:
            return branch
        if model is Thread and thread is not None and pk == thread.id:
            return thread
        return None

    class _NoopTx:
        async def __aenter__(self) -> None:
            return None

        async def __aexit__(self, *args: object) -> None:
            return None

    return SimpleNamespace(
        get=AsyncMock(side_effect=fake_get),
        flush=AsyncMock(),
        in_transaction=lambda: True,
        begin_nested=lambda: _NoopTx(),
        begin=lambda: _NoopTx(),
    )


def test_sanitize_title_cleans_quotes_markdown_and_punctuation() -> None:
    assert sanitize_title('  "Exploring Postgres Indexing."  ') == "Exploring Postgres Indexing"
    assert sanitize_title("# **Canvas Zoom Fix**:") == "Canvas Zoom Fix"
    assert sanitize_title("\n\n- Branching Chat Architecture.\nExtra line") == "Branching Chat Architecture"
    assert sanitize_title("   \n  ") is None


def test_build_fallback_title_collapses_whitespace_and_truncates() -> None:
    assert build_fallback_title("  How   does\n  ltree work?  ") == "How does ltree work?"
    long_prompt = "Explain how to design a high performance distributed event queue with retries and dead letter queues"
    fallback = build_fallback_title(long_prompt)
    assert fallback.endswith("…")
    assert len(fallback) <= 60
    assert build_fallback_title("   ") == "Untitled"


@pytest.mark.asyncio
async def test_root_branch_sets_both_thread_and_branch_titles() -> None:
    thread_id = uuid.uuid4()
    thread = SimpleNamespace(id=thread_id, title=None)
    branch = SimpleNamespace(id=1, thread_id=thread_id, path="root", title=None)
    session = _make_fake_session(branch=branch, thread=thread)

    calls: list[tuple[str, str]] = []

    async def fake_title_fn(user: str, assistant: str) -> str:
        calls.append((user, assistant))
        return '"Postgres Indexing Deep Dive."'

    runtime = AgentRuntime(title_fn=fake_title_fn)
    service = TitleService(agent_runtime=runtime)

    branch_title, thread_title = await service.generate_and_persist_if_needed(
        session,  # type: ignore[arg-type]
        1,
        "How do GiST indexes work in Postgres?",
        "GiST stands for Generalized Search Tree...",
    )

    assert branch_title == "Postgres Indexing Deep Dive"
    assert thread_title == "Postgres Indexing Deep Dive"
    assert branch.title == "Postgres Indexing Deep Dive"
    assert thread.title == "Postgres Indexing Deep Dive"
    assert len(calls) == 1


@pytest.mark.asyncio
async def test_child_branch_sets_only_branch_title() -> None:
    thread_id = uuid.uuid4()
    thread = SimpleNamespace(id=thread_id, title="Existing Thread Title")
    branch = SimpleNamespace(id=2, thread_id=thread_id, path="root.child1", title=None)
    session = _make_fake_session(branch=branch, thread=thread)

    async def fake_title_fn(_user: str, _assistant: str) -> str:
        return "Comparing B-Tree and GiST"

    service = TitleService(agent_runtime=AgentRuntime(title_fn=fake_title_fn))

    branch_title, thread_title = await service.generate_and_persist_if_needed(
        session,  # type: ignore[arg-type]
        2,
        "Compare B-Tree and GiST",
        "B-Tree excels at equality and range queries...",
    )

    assert branch_title == "Comparing B-Tree and GiST"
    assert thread_title is None
    assert branch.title == "Comparing B-Tree and GiST"
    assert thread.title == "Existing Thread Title"


@pytest.mark.asyncio
async def test_already_titled_branch_skips_generation() -> None:
    thread_id = uuid.uuid4()
    thread = SimpleNamespace(id=thread_id, title="Saved Thread")
    branch = SimpleNamespace(id=1, thread_id=thread_id, path="root", title="Saved Root")
    session = _make_fake_session(branch=branch, thread=thread)

    title_fn = AsyncMock(return_value="Should Not Be Called")
    service = TitleService(agent_runtime=AgentRuntime(title_fn=title_fn))

    result = await service.generate_and_persist_if_needed(
        session,  # type: ignore[arg-type]
        1,
        "Follow-up question",
        "Follow-up answer",
    )

    assert result == (None, None)
    title_fn.assert_not_awaited()


@pytest.mark.asyncio
async def test_timeout_and_errors_use_deterministic_fallback() -> None:
    thread_id = uuid.uuid4()
    thread = SimpleNamespace(id=thread_id, title=None)
    branch = SimpleNamespace(id=1, thread_id=thread_id, path="root", title=None)
    session = _make_fake_session(branch=branch, thread=thread)

    async def slow_title_fn(_user: str, _assistant: str) -> str:
        await asyncio.sleep(1.0)
        return "Too Late"

    service = TitleService(
        agent_runtime=AgentRuntime(title_fn=slow_title_fn),
        timeout_seconds=0.01,
    )

    branch_title, thread_title = await service.generate_and_persist_if_needed(
        session,  # type: ignore[arg-type]
        1,
        "Explain React Flow viewport math",
        "Viewport coordinates map...",
    )

    assert branch_title == "Explain React Flow viewport math"
    assert thread_title == "Explain React Flow viewport math"
