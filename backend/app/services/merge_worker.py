from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.errors.exceptions import AppError
from app.models.graph import MergeEvent
from app.observability.metrics import inc_merges_dlq, inc_merges_succeeded
from app.persistence.graph_repository import GraphRepository
from app.settings import Settings, get_settings

log = logging.getLogger(__name__)

ApplyMergeFn = Callable[[AsyncSession, MergeEvent], Awaitable[None]]


class MergeQueueWorker:
    """Polls pending merge events and applies append-only merge blocks with retry/DLQ."""

    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        *,
        repository: GraphRepository | None = None,
        settings: Settings | None = None,
        poll_interval_seconds: float = 1.0,
        apply_fn: ApplyMergeFn | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._repository = repository or GraphRepository()
        self._settings = settings or get_settings()
        self._poll_interval_seconds = poll_interval_seconds
        self._apply_fn = apply_fn
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()

    def start(self) -> None:
        if self._task is not None and not self._task.done():
            return
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_loop(), name="merge-queue-worker")

    async def stop(self) -> None:
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                async with self._session_factory() as session:
                    await self.run_once(session)
                    await session.commit()
            except Exception:
                log.exception("merge worker tick failed")
            try:
                await asyncio.wait_for(
                    self._stop_event.wait(),
                    timeout=self._poll_interval_seconds,
                )
            except TimeoutError:
                continue

    async def run_once(
        self,
        session: AsyncSession,
        *,
        max_events: int | None = None,
    ) -> int:
        now = datetime.now(UTC)
        parent_ids = await self._repository.fetch_parent_branch_ids_with_due_merges(
            session,
            now=now,
        )
        processed = 0
        for parent_id in parent_ids:
            if max_events is not None and processed >= max_events:
                break
            event = await self._repository.fetch_head_due_merge_for_parent(
                session,
                parent_branch_id=parent_id,
                now=now,
            )
            if event is None:
                continue
            await self._process_event(session, event)
            processed += 1
        return processed

    async def _process_event(self, session: AsyncSession, event: MergeEvent) -> None:
        try:
            if self._apply_fn is not None:
                await self._apply_fn(session, event)
            else:
                await self._repository.apply_merge_block(session, event)
            await self._repository.mark_merge_succeeded(session, event)
            inc_merges_succeeded()
        except AppError as exc:
            await self._repository.mark_merge_retry_or_dlq(
                session,
                event,
                error_message=exc.message,
                max_attempts=self._settings.merge_max_attempts,
                retry_base_seconds=self._settings.merge_retry_base_seconds,
            )
            if event.status == "dlq":
                inc_merges_dlq()
        except Exception as exc:  # noqa: BLE001
            await self._repository.mark_merge_retry_or_dlq(
                session,
                event,
                error_message=str(exc),
                max_attempts=self._settings.merge_max_attempts,
                retry_base_seconds=self._settings.merge_retry_base_seconds,
            )
            if event.status == "dlq":
                inc_merges_dlq()
