from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import DbSession
from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import forbidden
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import MergeEventAdminItem

router = APIRouter(tags=["merge-events"])


@router.get(
    "/merge-events/{merge_event_id}",
    response_model=MergeEventAdminItem,
)
async def get_merge_event(
    merge_event_id: int,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
) -> MergeEventAdminItem:
    repo = GraphRepository()
    event = await repo.get_merge_event_for_owner(
        session,
        merge_event_id=merge_event_id,
        owner_id=user.id,
    )
    if event is None:
        raise forbidden()
    return MergeEventAdminItem.model_validate(event)
