from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import stream_lock_active
from app.models.graph import Branch
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import SseDoneEvent, SseTokenEvent
from app.services.agent_runtime import AgentRuntime, get_agent_runtime
from app.services.context_service import ContextService
from app.services.stream_service import StreamService


class MessagePipelineService:
    def __init__(
        self,
        *,
        repository: GraphRepository | None = None,
        stream_service: StreamService | None = None,
        context_service: ContextService | None = None,
        agent_runtime: AgentRuntime | None = None,
    ) -> None:
        self._repository = repository or GraphRepository()
        self._stream_service = stream_service or StreamService(self._repository)
        self._context_service = context_service or ContextService(self._repository)
        self._agent_runtime = agent_runtime

    def _runtime(self) -> AgentRuntime:
        return self._agent_runtime or get_agent_runtime()

    async def stream_message(
        self,
        session: AsyncSession,
        branch_id: int,
        user_content: str,
    ) -> AsyncIterator[SseTokenEvent | SseDoneEvent]:
        branch = await session.get(Branch, branch_id)
        if branch is None:
            raise ValueError("branch not found")
        if branch.is_streaming:
            raise stream_lock_active(branch)

        warning: dict[str, Any] | None = None
        error: dict[str, Any] | None = None
        assistant_content = ""
        assistant_message_id: uuid.UUID | None = None

        await self._stream_service.start_stream(session, branch_id)

        await self._repository.create_message(
            session,
            branch_id=branch_id,
            role="user",
            content=user_content,
        )

        context_result = await self._context_service.build_context(
            session,
            branch_id,
        )
        warning = context_result.warning
        llm_messages = list(context_result.messages)
        llm_messages.append({"role": "user", "content": user_content})

        try:
            async for token in self._runtime().stream_completion(llm_messages):
                assistant_content += token
                yield SseTokenEvent(type="token", delta=token)
        except Exception as exc:
            error = {
                "kind": "stream_interrupted",
                "message": str(exc),
            }

        metadata: dict[str, Any] | None = None
        if warning is not None or error is not None:
            metadata = {}
            if warning is not None:
                metadata["warning"] = warning
            if error is not None:
                metadata["error"] = error

        assistant_message = await self._repository.create_message(
            session,
            branch_id=branch_id,
            role="assistant",
            content=assistant_content,
            metadata_json=metadata,
        )
        assistant_message_id = assistant_message.id
        await session.flush()

        await self._stream_service.end_stream(session, branch_id)

        yield SseDoneEvent(
            type="done",
            message_id=assistant_message_id,
            warning=warning,
            error=error,
        )

    async def stream_sse_frames(
        self,
        session: AsyncSession,
        branch_id: int,
        user_content: str,
    ) -> AsyncIterator[str]:
        async for event in self.stream_message(session, branch_id, user_content):
            yield f"data: {event.model_dump_json()}\n\n"
