from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import merge_no_parent_branch, validation_error
from app.models.graph import Branch
from app.observability.metrics import inc_merges_queued
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import MergeResponse


class MergeService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def request_merge(
        self,
        session: AsyncSession,
        *,
        child_branch_id: int,
        owner_id: uuid.UUID,
        idempotency_key: str,
        summary: str | None = None,
    ) -> MergeResponse:
        del owner_id  # ownership enforced at API layer before enqueue

        child_branch = await session.get(Branch, child_branch_id)
        if child_branch is None:
            raise validation_error(message="Branch not found")

        if child_branch.parent_branch_id is None:
            raise merge_no_parent_branch()

        merge_event, existing = await self._repository.enqueue_merge_event(
            session,
            target_branch_id=child_branch.parent_branch_id,
            source_branch_id=child_branch_id,
            idempotency_key=idempotency_key,
            operator_summary=summary,
        )
        if not existing:
            inc_merges_queued()
        return MergeResponse(
            merge_event_id=merge_event.id,
            existing=existing,
            status=merge_event.status,
        )
