from __future__ import annotations

import hmac
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request

from app.api.deps import DbSession
from app.errors.exceptions import forbidden, unauthorized
from app.services.merge_worker import MergeQueueWorker
from app.settings import get_settings

router = APIRouter(prefix="/internal", tags=["internal"])


def verify_internal_cron_auth(
    authorization: Annotated[str | None, Header(alias="Authorization")] = None,
) -> None:
    if authorization is None or not authorization.strip():
        raise unauthorized("Missing Authorization bearer token")
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise unauthorized("Invalid Authorization header; expected Bearer token")

    provided = parts[1].strip()
    settings = get_settings()
    expected = settings.cron_secret or settings.app_secret
    if not hmac.compare_digest(provided, expected):
        raise forbidden("Invalid internal cron secret")


@router.api_route(
    "/merge-queue/tick",
    methods=["POST", "GET"],
    dependencies=[Depends(verify_internal_cron_auth)],
)
async def trigger_merge_queue_tick(
    request: Request,
    session: DbSession,
) -> dict[str, int]:
    """Process one bounded batch of due merge events using SKIP LOCKED.

    Accepts both POST (manual/internal callers) and GET (Vercel Cron Jobs).
    """
    settings = get_settings()
    worker = MergeQueueWorker(
        request.app.state.session_factory,
        settings=settings,
    )
    processed = await worker.run_once(
        session,
        max_events=settings.merge_tick_batch_size,
    )
    return {"processed": processed}
