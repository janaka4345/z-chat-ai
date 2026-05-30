from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth.dependencies import CurrentUser, get_current_user
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import BranchResponse
from app.schemas.threads import CreateThreadResponse, ThreadResponse
from app.api.deps import DbSession

router = APIRouter(tags=["threads"])


@router.post("/threads", status_code=201, response_model=CreateThreadResponse)
async def create_thread(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
) -> CreateThreadResponse:
    repo = GraphRepository()
    thread, root_branch = await repo.create_thread_with_root_branch(
        session,
        owner_id=user.id,
    )
    return CreateThreadResponse(
        thread=ThreadResponse.model_validate(thread),
        root_branch=BranchResponse.model_validate(root_branch),
    )
