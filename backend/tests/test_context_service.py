"""Context assembly service — hybrid adaptive path-only ancestry."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Message
from app.persistence.graph_repository import GraphRepository
from app.services.context_service import ContextService
from app.settings import get_settings
from tests.conftest import seed_branch_chain


async def _seed_many_messages(
    db_session: AsyncSession,
    *,
    branch_id: int,
    count: int,
    content_prefix: str,
) -> None:
    base = datetime(2026, 1, 1, 0, 0, 0, tzinfo=UTC)
    for index in range(count):
        db_session.add(
            Message(
                branch_id=branch_id,
                role="user" if index % 2 == 0 else "assistant",
                content=f"{content_prefix} turn {index} " + ("x" * 80),
                created_at=base + timedelta(seconds=index),
            )
        )
    await db_session.commit()


@pytest.mark.asyncio
async def test_hybrid_adaptive_context(
    db_session: AsyncSession,
    clear_settings_cache,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CONTEXT_TOKEN_THRESHOLD", "100")
    monkeypatch.setenv("CONTEXT_RECENT_TURNS", "4")
    get_settings.cache_clear()

    _thread, branches, _messages = await seed_branch_chain(
        db_session,
        depth=2,
    )
    leaf = branches[-1]
    await _seed_many_messages(
        db_session,
        branch_id=leaf.id,
        count=12,
        content_prefix="leaf",
    )

    summarized_lengths: list[int] = []

    async def fake_summarize(text: str) -> str:
        summarized_lengths.append(len(text))
        return "condensed earlier context"

    service = ContextService(summarize_fn=fake_summarize)
    result = await service.build_context(db_session, leaf.id)

    assert result.warning is None
    assert summarized_lengths, "summarizer should run when over threshold"
    assert len(result.messages) == 5  # 1 summary + 4 recent
    assert result.messages[0]["role"] == "system"
    assert "condensed earlier context" in result.messages[0]["content"]
    recent_contents = [message["content"] for message in result.messages[1:]]
    assert len(recent_contents) == 4
    assert any("leaf turn" in content for content in recent_contents)
    assert not any("leaf turn 0" in content for content in recent_contents)


@pytest.mark.asyncio
async def test_threshold_from_settings(
    db_session: AsyncSession,
    clear_settings_cache,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CONTEXT_TOKEN_THRESHOLD", "50000")
    get_settings.cache_clear()

    _thread, branches, _messages = await seed_branch_chain(db_session, depth=1)
    await _seed_many_messages(
        db_session,
        branch_id=branches[0].id,
        count=8,
        content_prefix="root",
    )

    summarize_called = False

    async def fake_summarize(_text: str) -> str:
        nonlocal summarize_called
        summarize_called = True
        return "should not run"

    service = ContextService(summarize_fn=fake_summarize)
    result = await service.build_context(db_session, branches[0].id)

    assert summarize_called is False
    assert result.warning is None
    assert len(result.messages) == 8 + 1  # seed message + 8 added


@pytest.mark.asyncio
async def test_summarizer_fallback_on_failure(
    db_session: AsyncSession,
    clear_settings_cache,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CONTEXT_TOKEN_THRESHOLD", "50")
    monkeypatch.setenv("CONTEXT_RECENT_TURNS", "2")
    monkeypatch.setenv("SUMMARIZER_FALLBACK_TURNS", "3")
    get_settings.cache_clear()

    _thread, branches, _messages = await seed_branch_chain(db_session, depth=1)
    await _seed_many_messages(
        db_session,
        branch_id=branches[0].id,
        count=10,
        content_prefix="fail",
    )

    async def failing_summarize(_text: str) -> str:
        raise RuntimeError("summarizer unavailable")

    service = ContextService(summarize_fn=failing_summarize)
    result = await service.build_context(db_session, branches[0].id)

    assert result.warning == {"kind": "summarizer_fallback"}
    assert len(result.messages) == 3 + 2  # fallback prefix + recent


@pytest.mark.asyncio
async def test_path_only_ancestry_excludes_sibling(
    db_session: AsyncSession,
    clear_settings_cache,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    root, child = branches[0], branches[1]

    sibling = await repo.add_child_branch(
        db_session,
        thread_id=_thread.id,
        parent_branch_id=root.id,
        path="root.sibling",
    )
    db_session.add(
        Message(
            branch_id=sibling.id,
            role="assistant",
            content="sibling-only message " + ("y" * 200),
        )
    )
    await db_session.commit()

    service = ContextService()
    result = await service.build_context(db_session, child.id)
    contents = " ".join(message["content"] for message in result.messages)
    assert "sibling-only message" not in contents
    assert "branch depth 1 message" in contents
