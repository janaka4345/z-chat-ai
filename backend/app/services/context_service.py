from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.observability.metrics import inc_summarizer_fallback
from app.persistence.graph_repository import GraphRepository
from app.settings import Settings, get_settings

SummarizeFn = Callable[[str], Awaitable[str]]


@dataclass(frozen=True)
class ContextBuildResult:
    messages: list[dict[str, str]]
    warning: dict[str, Any] | None = None


def estimate_tokens(messages: list[dict[str, str]]) -> int:
    """Heuristic token estimate without tiktoken (chars / 4)."""
    total_chars = sum(len(message.get("content") or "") for message in messages)
    return max(1, total_chars // 4)


class ContextService:
    def __init__(
        self,
        repository: GraphRepository | None = None,
        settings: Settings | None = None,
        summarize_fn: SummarizeFn | None = None,
    ) -> None:
        self._repository = repository or GraphRepository()
        self._settings = settings or get_settings()
        self._summarize_fn = summarize_fn

    async def build_context(
        self,
        session: AsyncSession,
        branch_id: int,
    ) -> ContextBuildResult:
        ancestry = await self._repository.load_branch_ancestry_chain(
            session,
            branch_id,
        )
        branch_ids = [branch.id for branch in ancestry]
        db_messages = await self._repository.load_messages_for_branches(
            session,
            branch_ids,
        )
        raw_messages = [
            {"role": message.role, "content": message.content or ""}
            for message in db_messages
            if message.role in ("system", "user", "assistant")
        ]

        threshold = self._settings.context_token_threshold
        if estimate_tokens(raw_messages) <= threshold:
            return ContextBuildResult(messages=raw_messages)

        if len(raw_messages) <= 1:
            return ContextBuildResult(messages=raw_messages)

        recent_count = min(
            self._settings.context_recent_turns,
            len(raw_messages) - 1,
        )

        prefix = raw_messages[: len(raw_messages) - recent_count]
        recent = raw_messages[len(raw_messages) - recent_count :]

        prefix_text = "\n\n".join(
            f"{message['role']}: {message['content']}" for message in prefix
        )

        try:
            summary_text = await self._summarize(prefix_text)
        except Exception:  # noqa: BLE001
            fallback_count = min(
                self._settings.summarizer_fallback_turns,
                len(prefix),
            )
            fallback_prefix = prefix[-fallback_count:] if fallback_count else []
            inc_summarizer_fallback()
            return ContextBuildResult(
                messages=[*fallback_prefix, *recent],
                warning={"kind": "summarizer_fallback"},
            )

        summary_message = {
            "role": "system",
            "content": f"Summary of earlier conversation:\n{summary_text}",
        }
        return ContextBuildResult(messages=[summary_message, *recent])

    async def _summarize(self, text: str) -> str:
        if self._summarize_fn is not None:
            return await self._summarize_fn(text)
        from app.services.agent_runtime import AgentRuntime

        runtime = AgentRuntime()
        return await runtime.summarize(text)
