from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import SseDoneEvent, SseTokenEvent
from app.services.agent_runtime import AgentRuntime, get_agent_runtime
from app.services.context_service import ContextService
from app.services.stream_service import StreamService
from app.services.title_service import TitleService


class MessagePipelineService:
    def __init__(
        self,
        *,
        repository: GraphRepository | None = None,
        stream_service: StreamService | None = None,
        context_service: ContextService | None = None,
        agent_runtime: AgentRuntime | None = None,
        title_service: TitleService | None = None,
    ) -> None:
        self._repository = repository or GraphRepository()
        self._stream_service = stream_service or StreamService(self._repository)
        self._context_service = context_service or ContextService(self._repository)
        self._agent_runtime = agent_runtime
        self._title_service = title_service or TitleService(
            agent_runtime=agent_runtime
        )

    def _runtime(self) -> AgentRuntime:
        return self._agent_runtime or get_agent_runtime()

    async def stream_message(
        self,
        session: AsyncSession,
        branch_id: int,
        user_content: str,
        *,
        stream_lock_held: bool = False,
    ) -> AsyncIterator[SseTokenEvent | SseDoneEvent]:
        warning: dict[str, Any] | None = None
        error: dict[str, Any] | None = None
        assistant_content = ""
        assistant_message_id: uuid.UUID | None = None
        lock_needs_release = stream_lock_held

        try:
            if not stream_lock_held:
                await self._stream_service.start_stream(session, branch_id)
                lock_needs_release = True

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

            try:
                async for token in self._runtime().stream_completion(llm_messages):
                    assistant_content += token
                    yield SseTokenEvent(type="token", delta=token)
            except Exception as exc:  # noqa: BLE001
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

            branch_title, thread_title = (
                await self._title_service.generate_and_persist_if_needed(
                    session,
                    branch_id,
                    user_content,
                    assistant_content,
                )
            )

            yield SseDoneEvent(
                type="done",
                message_id=assistant_message_id,
                warning=warning,
                error=error,
                branch_title=branch_title,
                thread_title=thread_title,
            )
        finally:
            if lock_needs_release:
                await self._stream_service.end_stream(session, branch_id)

    async def stream_sse_frames(
        self,
        session: AsyncSession,
        branch_id: int,
        user_content: str,
        *,
        stream_lock_held: bool = False,
    ) -> AsyncIterator[str]:
        async for event in self.stream_message(
            session,
            branch_id,
            user_content,
            stream_lock_held=stream_lock_held,
        ):
            yield f"data: {event.model_dump_json()}\n\n"
