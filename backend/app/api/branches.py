from __future__ import annotations

import logging
import uuid
from collections.abc import AsyncIterator
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import StreamingResponse

from app.api.deps import DbSession
from app.auth.authorization import authorize_branch_owner, authorize_thread_owner
from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import AppError, validation_error
from app.persistence.graph_repository import GraphRepository
from app.rate_limit import (
    fork_rate_limit,
    is_rate_limit_exempt,
    limiter,
    merge_rate_limit,
    messages_rate_limit,
)
from app.request_context import request_id_ctx
from app.schemas.branches import (
    BranchLayoutBatchRequest,
    BranchResponse,
    ForkRequest,
    ForkResponse,
    MergeRequest,
    MergeResponse,
    MessageStreamRequest,
)
from app.schemas.messages import MessageResponse
from app.services.fork_service import ForkService
from app.services.merge_service import MergeService
from app.services.message_pipeline_service import MessagePipelineService
from app.services.stream_service import StreamService

router = APIRouter(tags=["branches"])
log = logging.getLogger(__name__)


def _request_id() -> str:
    return request_id_ctx.get() or ""


def _to_branch_response(
    branch: object,
    fork_source_message_id: uuid.UUID | None,
) -> BranchResponse:
    return BranchResponse.model_validate(branch).model_copy(
        update={"fork_source_message_id": fork_source_message_id},
    )


@router.get(
    "/threads/{thread_id}/branches",
    response_model=list[BranchResponse],
)
async def list_thread_branches(
    thread_id: uuid.UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    after_created_at: Annotated[datetime | None, Query()] = None,
    after_id: Annotated[int | None, Query()] = None,
) -> list[BranchResponse]:
    route = f"GET /api/v1/threads/{thread_id}/branches"
    await authorize_thread_owner(
        session,
        thread_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    repo = GraphRepository()
    try:
        branch_rows = await repo.list_branches_keyset(
            session,
            thread_id=thread_id,
            after_created_at=after_created_at,
            after_id=after_id,
            limit=limit,
        )
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [
        _to_branch_response(branch, fork_source_message_id)
        for branch, fork_source_message_id in branch_rows
    ]


@router.patch(
    "/threads/{thread_id}/branches/layout",
    response_model=list[BranchResponse],
)
async def update_thread_branches_layout(
    thread_id: uuid.UUID,
    body: BranchLayoutBatchRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
) -> list[BranchResponse]:
    route = f"PATCH /api/v1/threads/{thread_id}/branches/layout"
    await authorize_thread_owner(
        session,
        thread_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    repo = GraphRepository()
    branch_rows = await repo.update_branches_layout(
        session,
        thread_id=thread_id,
        updates=body.updates,
    )
    return [
        _to_branch_response(branch, fork_source_message_id)
        for branch, fork_source_message_id in branch_rows
    ]


@router.get(
    "/branches/{branch_id}/messages",
    response_model=list[MessageResponse],
)
async def list_branch_messages(
    branch_id: int,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    after_created_at: Annotated[datetime | None, Query()] = None,
    after_id: Annotated[uuid.UUID | None, Query()] = None,
    before_created_at: Annotated[datetime | None, Query()] = None,
    before_id: Annotated[uuid.UUID | None, Query()] = None,
    order: Annotated[Literal["asc", "desc"], Query()] = "asc",
) -> list[MessageResponse]:
    route = f"GET /api/v1/branches/{branch_id}/messages"
    await authorize_branch_owner(
        session,
        branch_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    repo = GraphRepository()
    try:
        messages = await repo.list_messages_keyset(
            session,
            branch_id=branch_id,
            after_created_at=after_created_at,
            after_id=after_id,
            before_created_at=before_created_at,
            before_id=before_id,
            order=order,
            limit=limit,
        )
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [MessageResponse.model_validate(message) for message in messages]


@router.post(
    "/branches/{branch_id}/fork",
    response_model=ForkResponse,
)
@limiter.limit(fork_rate_limit, exempt_when=is_rate_limit_exempt)
async def fork_branch(
    request: Request,
    branch_id: int,
    body: ForkRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    response: Response,
) -> ForkResponse:
    route = f"POST /api/v1/branches/{branch_id}/fork"
    await authorize_branch_owner(
        session,
        branch_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    fork_service = ForkService()
    result = await fork_service.fork(
        session,
        owner_id=user.id,
        source_branch_id=branch_id,
        source_message_id=body.source_message_id,
        client_request_id=body.client_request_id,
    )
    response.status_code = 200 if result.existing else 201
    return result


@router.post(
    "/branches/{branch_id}/merge",
    response_model=MergeResponse,
)
@limiter.limit(merge_rate_limit, exempt_when=is_rate_limit_exempt)
async def merge_branch(
    request: Request,
    branch_id: int,
    body: MergeRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    response: Response,
) -> MergeResponse:
    route = f"POST /api/v1/branches/{branch_id}/merge"
    await authorize_branch_owner(
        session,
        branch_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    merge_service = MergeService()
    result = await merge_service.request_merge(
        session,
        child_branch_id=branch_id,
        owner_id=user.id,
        idempotency_key=body.idempotency_key,
        summary=body.summary,
    )
    response.status_code = 200 if result.existing else 201
    return result


@router.post("/branches/{branch_id}/messages")
@limiter.limit(messages_rate_limit, exempt_when=is_rate_limit_exempt)
async def stream_branch_messages(
    branch_id: int,
    body: MessageStreamRequest,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    request: Request,
) -> StreamingResponse:
    route = f"POST /api/v1/branches/{branch_id}/messages"
    factory = request.app.state.session_factory

    async with factory() as session:
        await authorize_branch_owner(
            session,
            branch_id,
            user,
            request_id=_request_id(),
            route=route,
        )
        stream_service = StreamService()
        try:
            await stream_service.start_stream(session, branch_id)
            await session.commit()
        except AppError:
            await session.rollback()
            raise
        except Exception:
            await session.rollback()
            raise

    pipeline = MessagePipelineService()

    async def sse_generator() -> AsyncIterator[str]:
        try:
            async with factory() as session:
                try:
                    async for frame in pipeline.stream_sse_frames(
                        session,
                        branch_id,
                        body.content,
                        stream_lock_held=True,
                    ):
                        yield frame
                    await session.commit()
                except AppError:
                    await session.rollback()
                    raise
                except Exception:
                    await session.rollback()
                    raise
        finally:
            async with factory() as cleanup_session:
                cleanup_service = StreamService()
                try:
                    await cleanup_service.end_stream(cleanup_session, branch_id)
                    await cleanup_session.commit()
                except Exception:
                    await cleanup_session.rollback()
                    log.exception(
                        "Failed to release stream lock for branch %s",
                        branch_id,
                    )
                    raise

    return StreamingResponse(sse_generator(), media_type="text/event-stream")


@router.post(
    "/branches/{branch_id}/stream/start",
    response_model=BranchResponse,
)
async def start_branch_stream(
    branch_id: int,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
) -> BranchResponse:
    route = f"POST /api/v1/branches/{branch_id}/stream/start"
    await authorize_branch_owner(
        session,
        branch_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    stream_service = StreamService()
    branch = await stream_service.start_stream(session, branch_id)
    return BranchResponse.model_validate(branch)


@router.post(
    "/branches/{branch_id}/stream/end",
    response_model=BranchResponse,
)
async def end_branch_stream(
    branch_id: int,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
) -> BranchResponse:
    route = f"POST /api/v1/branches/{branch_id}/stream/end"
    await authorize_branch_owner(
        session,
        branch_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    stream_service = StreamService()
    branch = await stream_service.end_stream(session, branch_id)
    return BranchResponse.model_validate(branch)
