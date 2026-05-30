from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch
from app.persistence.graph_repository import GraphRepository, _managed_transaction

class StreamService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def start_stream(self, session: AsyncSession, branch_id: int) -> Branch:
        async with _managed_transaction(session):
            branch = await session.get(Branch, branch_id)
            if branch is None:
                raise ValueError("branch not found")
            branch.is_streaming = True
            branch.stream_started_at = datetime.now(timezone.utc)
            return branch

    async def end_stream(self, session: AsyncSession, branch_id: int) -> Branch:
        async with _managed_transaction(session):
            branch = await session.get(Branch, branch_id)
            if branch is None:
                raise ValueError("branch not found")
            branch.is_streaming = False
            branch.stream_started_at = None
            return branch
