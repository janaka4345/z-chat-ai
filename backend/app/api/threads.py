from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import validation_error
from app.observability.metrics import inc_branches_created
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import BranchResponse
from app.schemas.threads import CreateThreadResponse, ThreadResponse
from app.api.deps import DbSession

router = APIRouter(tags=["threads"])


@router.get("/threads", response_model=list[ThreadResponse])
async def list_threads(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    after_created_at: Annotated[datetime | None, Query()] = None,
    after_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[ThreadResponse]:
    repo = GraphRepository()
    try:
        threads = await repo.list_threads_keyset(
            session,
            owner_id=user.id,
            after_created_at=after_created_at,
            after_id=after_id,
            limit=limit,
        )
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [ThreadResponse.model_validate(thread) for thread in threads]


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
    inc_branches_created()
    return CreateThreadResponse(
        thread=ThreadResponse.model_validate(thread),
        root_branch=BranchResponse.model_validate(root_branch),
    )
