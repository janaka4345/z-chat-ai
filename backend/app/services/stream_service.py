from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import forbidden, not_found, stream_lock_active
from app.models.graph import Branch, Thread
from app.persistence.graph_repository import (
    GraphRepository,
    _managed_transaction,
    clear_stale_stream_lock,
)


class StreamService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def start_stream(
        self,
        session: AsyncSession,
        branch_id: int,
        *,
        owner_id: uuid.UUID | None = None,
    ) -> Branch:
        async with _managed_transaction(session):
            stmt = select(Branch).where(Branch.id == branch_id).with_for_update()
            branch = (await session.execute(stmt)).scalar_one_or_none()
            if branch is None:
                raise not_found(
                    "Branch not found",
                    details={"branch_id": branch_id},
                )
            if owner_id is not None:
                thread = await session.get(Thread, branch.thread_id)
                if thread is None or thread.owner_id != owner_id:
                    raise forbidden(
                        "You do not have access to this branch",
                        details={"branch_id": branch_id},
                    )
            clear_stale_stream_lock(branch)
            if branch.is_streaming:
                raise stream_lock_active(branch)
            branch.is_streaming = True
            branch.stream_started_at = datetime.now(UTC)
            return branch

    async def end_stream(
        self,
        session: AsyncSession,
        branch_id: int,
        *,
        owner_id: uuid.UUID | None = None,
    ) -> Branch:
        async with _managed_transaction(session):
            branch = await session.get(Branch, branch_id)
            if branch is None:
                raise not_found(
                    "Branch not found",
                    details={"branch_id": branch_id},
                )
            if owner_id is not None:
                thread = await session.get(Thread, branch.thread_id)
                if thread is None or thread.owner_id != owner_id:
                    raise forbidden(
                        "You do not have access to this branch",
                        details={"branch_id": branch_id},
                    )
            branch.is_streaming = False
            branch.stream_started_at = None
            return branch
