from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api.deps import DbSession
from app.auth.dependencies import CurrentUser, require_admin
from app.errors.exceptions import validation_error
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import MergeEventAdminItem
from app.services.merge_replay_service import MergeReplayService

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


class MergeReplayRequest(BaseModel):
    event_id: int | None = None
    thread_id: uuid.UUID | None = None
    status: str | None = None
    dry_run: bool = True
    limit: int = Field(default=100, ge=1, le=500)


class MergeReplayResponse(BaseModel):
    dry_run: bool
    candidate_count: int
    replayed_count: int
    skipped_count: int
    candidate_ids: list[int]
    replayed_ids: list[int]
    skipped_ids: list[int]


@router.get(
    "/merge-queue/dlq",
    response_model=list[MergeEventAdminItem],
)
async def list_merge_dlq(
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[MergeEventAdminItem]:
    repo = GraphRepository()
    try:
        events = await repo.list_dlq_merge_events(session, limit=limit)
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [MergeEventAdminItem.model_validate(event) for event in events]


@router.get(
    "/merge-queue/pending",
    response_model=list[MergeEventAdminItem],
)
async def list_merge_pending(
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[MergeEventAdminItem]:
    repo = GraphRepository()
    try:
        events = await repo.list_pending_merge_events(session, limit=limit)
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [MergeEventAdminItem.model_validate(event) for event in events]


@router.post(
    "/merge-queue/replay",
    response_model=MergeReplayResponse,
)
async def replay_merge_events(
    body: MergeReplayRequest,
    admin_user: Annotated[CurrentUser, Depends(require_admin)],
    session: DbSession,
) -> MergeReplayResponse:
    service = MergeReplayService()
    result = await service.replay(
        session,
        operator=str(admin_user.id),
        event_id=body.event_id,
        thread_id=body.thread_id,
        status=body.status,
        dry_run=body.dry_run,
        limit=body.limit,
    )
    return MergeReplayResponse(
        dry_run=result.dry_run,
        candidate_count=result.candidate_count,
        replayed_count=result.replayed_count,
        skipped_count=result.skipped_count,
        candidate_ids=result.candidate_ids,
        replayed_ids=result.replayed_ids,
        skipped_ids=result.skipped_ids,
    )
