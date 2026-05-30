from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser
from app.errors.exceptions import forbidden
from app.models.graph import Branch, Thread

audit_log = logging.getLogger("authz.audit")


def emit_authz_denied(
    *,
    request_id: str,
    attempted_user_id: uuid.UUID,
    owner_id: uuid.UUID | None,
    resource_type: str,
    resource_id: str,
    route: str,
) -> None:
    audit_log.warning(
        json.dumps(
            {
                "request_id": request_id,
                "attempted_user_id": str(attempted_user_id),
                "owner_id": str(owner_id) if owner_id else None,
                "resource_type": resource_type,
                "resource_id": resource_id,
                "route": route,
                "outcome": "forbidden",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
    )


async def authorize_thread_owner(
    session: AsyncSession,
    thread_id: uuid.UUID,
    user: CurrentUser,
    request_id: str,
    route: str,
) -> Thread:
    thread = await session.get(Thread, thread_id)
    if thread is None:
        raise forbidden()
    if thread.owner_id != user.id:
        emit_authz_denied(
            request_id=request_id,
            attempted_user_id=user.id,
            owner_id=thread.owner_id,
            resource_type="thread",
            resource_id=str(thread_id),
            route=route,
        )
        raise forbidden()
    return thread


async def authorize_branch_owner(
    session: AsyncSession,
    branch_id: int,
    user: CurrentUser,
    request_id: str,
    route: str,
) -> tuple[Branch, Thread]:
    stmt = (
        select(Branch, Thread)
        .join(Thread, Branch.thread_id == Thread.id)
        .where(Branch.id == branch_id)
    )
    row = (await session.execute(stmt)).one_or_none()
    if row is None:
        raise forbidden()
    branch, thread = row
    if thread.owner_id != user.id:
        emit_authz_denied(
            request_id=request_id,
            attempted_user_id=user.id,
            owner_id=thread.owner_id,
            resource_type="branch",
            resource_id=str(branch_id),
            route=route,
        )
        raise forbidden()
    return branch, thread
