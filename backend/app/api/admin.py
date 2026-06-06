from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import DbSession
from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import validation_error
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import MergeEventAdminItem

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get(
    "/merge-queue/dlq",
    response_model=list[MergeEventAdminItem],
)
async def list_merge_dlq(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[MergeEventAdminItem]:
    del user  # v1 dev identity — same gate as other graph routes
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
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[MergeEventAdminItem]:
    del user
    repo = GraphRepository()
    try:
        events = await repo.list_pending_merge_events(session, limit=limit)
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [MergeEventAdminItem.model_validate(event) for event in events]
