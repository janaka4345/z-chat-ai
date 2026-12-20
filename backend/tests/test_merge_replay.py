from __future__ import annotations

import json
import logging

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.cli.replay_merges import build_parser
from app.errors.exceptions import AppError
from app.persistence.graph_repository import GraphRepository
from app.services.merge_replay_service import MergeReplayService
from app.settings import get_settings
from tests.conftest import NON_OWNER_USER_ID, OWNER_USER_ID, seed_branch_chain


def test_replay_cli_parser_defaults_to_dry_run_and_supports_apply() -> None:
    parser = build_parser()
    dry = parser.parse_args(["--status", "dlq"])
    assert dry.dry_run is True
    assert dry.apply is False
    assert dry.status == "dlq"

    applied = parser.parse_args(["--event-id", "42", "--apply", "--operator", "ops"])
    assert applied.event_id == 42
    assert applied.apply is True
    assert applied.operator == "ops"


async def test_replay_requires_scope_filter(db_session: AsyncSession) -> None:
    service = MergeReplayService()
    with pytest.raises(AppError) as exc_info:
        await service.replay(db_session, operator="ops")
    assert exc_info.value.status_code == 422


async def test_replay_dry_run_idempotent_skip_and_apply_with_audit_log(
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )

    ev_dlq, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="replay-dlq-1",
    )
    await repo.mark_merge_retry_or_dlq(
        db_session,
        ev_dlq,
        error_message="boom",
        max_attempts=1,
        retry_base_seconds=30,
    )

    ev_already_applied, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="replay-already-applied",
    )
    await repo.apply_merge_block(db_session, ev_already_applied)
    await repo.mark_merge_retry_or_dlq(
        db_session,
        ev_already_applied,
        error_message="marked dlq after block persisted",
        max_attempts=1,
        retry_base_seconds=30,
    )
    await db_session.commit()

    audit_records: list[dict] = []

    class _AuditCapture(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            audit_records.append(json.loads(record.getMessage()))

    audit_logger = logging.getLogger("app.audit.merge_replay")
    handler = _AuditCapture()
    audit_logger.addHandler(handler)
    try:
        service = MergeReplayService()

        # 1. Dry-run: mutates nothing, skips already-applied event
        dry_res = await service.replay(
            db_session,
            operator="oncall-1",
            status="dlq",
            dry_run=True,
        )
        assert dry_res.dry_run is True
        assert dry_res.candidate_ids == [ev_dlq.id, ev_already_applied.id]
        assert dry_res.replayed_ids == [ev_dlq.id]
        assert dry_res.skipped_ids == [ev_already_applied.id]

        await db_session.refresh(ev_dlq)
        assert ev_dlq.status == "dlq"

        # 2. Apply: resets ev_dlq to pending, skips ev_already_applied
        apply_res = await service.replay(
            db_session,
            operator="oncall-1",
            status="dlq",
            dry_run=False,
        )
        assert apply_res.dry_run is False
        assert apply_res.replayed_ids == [ev_dlq.id]
        assert apply_res.skipped_ids == [ev_already_applied.id]

        await db_session.refresh(ev_dlq)
        assert ev_dlq.status == "pending"
        assert ev_dlq.attempt_count == 0
        assert ev_dlq.dlq_at is None
        assert ev_dlq.last_error is None
    finally:
        audit_logger.removeHandler(handler)

    assert len(audit_records) == 2
    assert audit_records[0]["event"] == "merge_replay"
    assert audit_records[0]["dry_run"] is True
    assert audit_records[1]["dry_run"] is False
    assert audit_records[1]["operator"] == "oncall-1"


async def test_http_admin_replay_enforces_rbac_and_defaults_dry_run(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ADMIN_USER_IDS", str(OWNER_USER_ID))
    get_settings.cache_clear()

    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    ev, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="http-replay-1",
    )
    await repo.mark_merge_retry_or_dlq(
        db_session,
        ev,
        error_message="transient",
        max_attempts=1,
        retry_base_seconds=30,
    )
    await db_session.commit()

    # Non-admin gets 403
    forbidden_resp = await api_client.post(
        "/api/v1/admin/merge-queue/replay",
        headers={"X-User-Id": str(NON_OWNER_USER_ID)},
        json={"status": "dlq"},
    )
    assert forbidden_resp.status_code == 403

    # Admin defaults to dry_run=True
    dry_resp = await api_client.post(
        "/api/v1/admin/merge-queue/replay",
        headers={"X-User-Id": str(OWNER_USER_ID)},
        json={"status": "dlq"},
    )
    assert dry_resp.status_code == 200
    assert dry_resp.json()["dry_run"] is True
    assert dry_resp.json()["replayed_ids"] == [ev.id]

    await db_session.refresh(ev)
    assert ev.status == "dlq"

    # Admin apply resets to pending
    apply_resp = await api_client.post(
        "/api/v1/admin/merge-queue/replay",
        headers={"X-User-Id": str(OWNER_USER_ID)},
        json={"status": "dlq", "dry_run": False},
    )
    assert apply_resp.status_code == 200
    assert apply_resp.json()["dry_run"] is False
    assert apply_resp.json()["replayed_ids"] == [ev.id]

    await db_session.refresh(ev)
    assert ev.status == "pending"
