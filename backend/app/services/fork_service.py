from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import BranchResponse, ForkResponse


class ForkService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def fork(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID,
        source_branch_id: int,
        source_message_id: uuid.UUID,
        client_request_id: str,
    ) -> ForkResponse:
        child, existing = await self._repository.fork_from_message(
            session,
            owner_id=owner_id,
            source_branch_id=source_branch_id,
            source_message_id=source_message_id,
            client_request_id=client_request_id,
        )
        return ForkResponse(
            branch=BranchResponse.model_validate(child),
            existing=existing,
        )
