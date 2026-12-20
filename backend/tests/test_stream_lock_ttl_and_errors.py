from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import AppError
from app.persistence.graph_repository import GraphRepository
from app.services.stream_service import StreamService
from app.settings import get_settings
from tests.conftest import NON_OWNER_USER_ID, OWNER_USER_ID, seed_thread_with_message


async def test_stale_stream_lock_auto_expires_on_start_stream(
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("STREAM_LOCK_TTL_SECONDS", "60")
    get_settings.cache_clear()

    _thread, branch, _msg = await seed_thread_with_message(db_session)
    branch.is_streaming = True
    branch.stream_started_at = datetime.now(UTC) - timedelta(seconds=120)
    await db_session.commit()

    captured: list[str] = []

    class _Capture(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            captured.append(record.getMessage())

    logger = logging.getLogger("app.persistence.graph_repository")
    handler = _Capture(level=logging.WARNING)
    logger.addHandler(handler)
    try:
        service = StreamService()
        updated = await service.start_stream(db_session, branch.id)
    finally:
        logger.removeHandler(handler)

    assert updated.is_streaming is True
    assert updated.stream_started_at is not None
    assert datetime.now(UTC) - updated.stream_started_at < timedelta(seconds=10)
    assert any("Auto-expiring stale stream lock" in msg for msg in captured)


async def test_missing_timestamp_stream_lock_auto_expires_on_fork(
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("STREAM_LOCK_TTL_SECONDS", "120")
    get_settings.cache_clear()

    _thread, branch, msg = await seed_thread_with_message(db_session)
    branch.is_streaming = True
    branch.stream_started_at = None
    await db_session.commit()

    repo = GraphRepository()
    child, existing = await repo.fork_from_message(
        db_session,
        owner_id=OWNER_USER_ID,
        source_branch_id=branch.id,
        source_message_id=msg.id,
        client_request_id="fork-after-stale-lock",
    )
    assert existing is False
    assert child.parent_branch_id == branch.id
    await db_session.refresh(branch)
    assert branch.is_streaming is False


async def test_active_stream_lock_still_rejects_concurrent_stream_and_fork(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("STREAM_LOCK_TTL_SECONDS", "120")
    get_settings.cache_clear()

    _thread, branch, msg = await seed_thread_with_message(db_session)
    branch.is_streaming = True
    branch.stream_started_at = datetime.now(UTC)
    await db_session.commit()

    headers = {"X-User-Id": str(OWNER_USER_ID)}
    start_resp = await api_client.post(
        f"/api/v1/branches/{branch.id}/stream/start",
        headers=headers,
    )
    assert start_resp.status_code == 409
    assert start_resp.json()["code"] == "STREAM_LOCK_ACTIVE"

    fork_resp = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=headers,
        json={
            "source_message_id": str(msg.id),
            "client_request_id": "blocked-fork",
        },
    )
    assert fork_resp.status_code == 409
    assert fork_resp.json()["code"] == "STREAM_LOCK_ACTIVE"


async def test_stream_service_raises_structured_404_and_403_errors(
    db_session: AsyncSession,
) -> None:
    _thread, branch, _msg = await seed_thread_with_message(
        db_session, owner_id=OWNER_USER_ID
    )
    service = StreamService()

    with pytest.raises(AppError) as not_found_exc:
        await service.start_stream(db_session, 999_999)
    assert not_found_exc.value.status_code == 404
    assert not_found_exc.value.code == "NOT_FOUND"

    with pytest.raises(AppError) as end_not_found_exc:
        await service.end_stream(db_session, 999_999)
    assert end_not_found_exc.value.status_code == 404
    assert end_not_found_exc.value.code == "NOT_FOUND"

    with pytest.raises(AppError) as forbidden_exc:
        await service.start_stream(
            db_session, branch.id, owner_id=NON_OWNER_USER_ID
        )
    assert forbidden_exc.value.status_code == 403
    assert forbidden_exc.value.code == "FORBIDDEN"

    with pytest.raises(AppError) as end_forbidden_exc:
        await service.end_stream(
            db_session, branch.id, owner_id=NON_OWNER_USER_ID
        )
    assert end_forbidden_exc.value.status_code == 403
    assert end_forbidden_exc.value.code == "FORBIDDEN"
