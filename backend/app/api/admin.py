from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import DbSession
from app.auth.dependencies import require_admin
from app.errors.exceptions import validation_error
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import MergeEventAdminItem

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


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
