from __future__ import annotations

import asyncio
import logging
import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, Thread
from app.persistence.graph_repository import _managed_transaction
from app.services.agent_runtime import AgentRuntime, get_agent_runtime

log = logging.getLogger(__name__)

TITLE_GENERATION_TIMEOUT_SECONDS = 5.0
MAX_TITLE_LENGTH = 80
FALLBACK_TITLE_MAX_LENGTH = 60

_WHITESPACE_RE = re.compile(r"\s+")


def _truncate_at_word(text: str, max_length: int, *, ellipsis: bool = False) -> str:
    if len(text) <= max_length:
        return text
    limit = max_length - 1 if ellipsis else max_length
    clipped = text[:limit].rstrip()
    last_space = clipped.rfind(" ")
    if last_space >= limit // 2:
        clipped = clipped[:last_space].rstrip()
    return f"{clipped}…" if ellipsis else clipped


def sanitize_title(raw: str) -> str | None:
    """Normalize LLM title output to a single concise plain-text line."""
    for line in raw.splitlines():
        cleaned = _WHITESPACE_RE.sub(" ", line).strip()
        if not cleaned:
            continue
        cleaned = cleaned.lstrip("#-• ").strip()
        cleaned = cleaned.strip("*_\"'`“”‘’").strip()
        cleaned = cleaned.rstrip(".:;").strip()
        cleaned = cleaned.strip("*_\"'`“”‘’").strip()
        if cleaned:
            return _truncate_at_word(cleaned, MAX_TITLE_LENGTH)
    return None


def build_fallback_title(user_content: str) -> str:
    """Deterministic fallback title derived from the first user prompt."""
    collapsed = _WHITESPACE_RE.sub(" ", user_content).strip()
    if not collapsed:
        return "Untitled"
    return _truncate_at_word(collapsed, FALLBACK_TITLE_MAX_LENGTH, ellipsis=True)


class TitleService:
    def __init__(
        self,
        *,
        agent_runtime: AgentRuntime | None = None,
        timeout_seconds: float = TITLE_GENERATION_TIMEOUT_SECONDS,
    ) -> None:
        self._agent_runtime = agent_runtime
        self._timeout_seconds = timeout_seconds

    def _runtime(self) -> AgentRuntime:
        return self._agent_runtime or get_agent_runtime()

    async def _generate_title_text(
        self,
        user_content: str,
        assistant_content: str,
    ) -> str:
        try:
            raw = await asyncio.wait_for(
                self._runtime().generate_title(user_content, assistant_content),
                timeout=self._timeout_seconds,
            )
            cleaned = sanitize_title(raw)
            if cleaned is not None:
                return cleaned
        except TimeoutError:
            log.warning(
                "Title generation timed out after %.1fs; using fallback title",
                self._timeout_seconds,
            )
        except Exception:  # noqa: BLE001
            log.warning(
                "Title generation failed; using fallback title",
                exc_info=True,
            )
        return build_fallback_title(user_content)

    async def generate_and_persist_if_needed(
        self,
        session: AsyncSession,
        branch_id: int,
        user_content: str,
        assistant_content: str,
    ) -> tuple[str | None, str | None]:
        """Generate and persist titles on the first exchange for untitled branches/threads.

        Returns ``(branch_title, thread_title)`` for whichever titles were newly set.
        """
        branch = await session.get(Branch, branch_id)
        if branch is None:
            return None, None

        is_root = str(branch.path) == "root"
        thread = await session.get(Thread, branch.thread_id) if is_root else None

        needs_branch_title = branch.title is None
        needs_thread_title = thread is not None and thread.title is None
        if not needs_branch_title and not needs_thread_title:
            return None, None

        title = await self._generate_title_text(user_content, assistant_content)
        updated_branch_title: str | None = None
        updated_thread_title: str | None = None

        async with _managed_transaction(session):
            if needs_branch_title:
                branch.title = title
                updated_branch_title = title
            if needs_thread_title and thread is not None:
                thread.title = title
                updated_thread_title = title
            await session.flush()

        return updated_branch_title, updated_thread_title
