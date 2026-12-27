from __future__ import annotations

import json
import logging
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import validation_error
from app.models.graph import Branch, MergeEvent
from app.persistence.graph_repository import GraphRepository, _managed_transaction

log = logging.getLogger("app.audit.merge_replay")
log.setLevel(logging.INFO)

ALLOWED_REPLAY_STATUSES = frozenset({"dlq", "pending", "succeeded"})


@dataclass(frozen=True)
class MergeReplayResult:
    dry_run: bool
    candidate_ids: list[int]
    replayed_ids: list[int]
    skipped_ids: list[int]

    @property
    def candidate_count(self) -> int:
        return len(self.candidate_ids)

    @property
    def replayed_count(self) -> int:
        return len(self.replayed_ids)

    @property
    def skipped_count(self) -> int:
        return len(self.skipped_ids)


class MergeReplayService:
    """Safe-mode merge-event replay service (dry-run by default, idempotent, audited)."""

    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def replay(
        self,
        session: AsyncSession,
        *,
        operator: str,
        event_id: int | None = None,
        thread_id: uuid.UUID | None = None,
        status: str | None = None,
        dry_run: bool = True,
        limit: int = 100,
    ) -> MergeReplayResult:
        if event_id is None and thread_id is None and status is None:
            raise validation_error(
                message="At least one scope filter (event_id, thread_id, or status) is required"
            )
        if status is not None and status not in ALLOWED_REPLAY_STATUSES:
            raise validation_error(
                message=f"Invalid status filter: {status!r}",
                details={"allowed": sorted(ALLOWED_REPLAY_STATUSES)},
            )
        if limit < 1 or limit > 500:
            raise validation_error(message="limit must be between 1 and 500")

        stmt = select(MergeEvent).order_by(MergeEvent.id.asc()).limit(limit)
        if thread_id is not None:
            stmt = stmt.join(
                Branch, MergeEvent.target_branch_id == Branch.id
            ).where(Branch.thread_id == thread_id)
        if event_id is not None:
            stmt = stmt.where(MergeEvent.id == event_id)
        if status is not None:
            stmt = stmt.where(MergeEvent.status == status)

        candidates = list((await session.execute(stmt)).scalars().all())
        candidate_ids = [ev.id for ev in candidates]
        replayed_ids: list[int] = []
        skipped_ids: list[int] = []

        async with _managed_transaction(session):
            now = datetime.now(UTC)
            for event in candidates:
                already_applied = await self._repository.merge_block_exists_for_event(
                    session,
                    target_branch_id=event.target_branch_id,
                    merge_event_id=event.id,
                )
                if already_applied:
                    skipped_ids.append(event.id)
                    continue

                replayed_ids.append(event.id)
                if not dry_run:
                    event.status = "pending"
                    event.attempt_count = 0
                    event.next_retry_at = now
                    event.dlq_at = None
                    event.last_error = None

        result = MergeReplayResult(
            dry_run=dry_run,
            candidate_ids=candidate_ids,
            replayed_ids=replayed_ids,
            skipped_ids=skipped_ids,
        )

        log.info(
            json.dumps(
                {
                    "event": "merge_replay",
                    "operator": operator,
                    "dry_run": dry_run,
                    "scope": {
                        "event_id": event_id,
                        "thread_id": str(thread_id) if thread_id is not None else None,
                        "status": status,
                        "limit": limit,
                    },
                    "candidate_ids": candidate_ids,
                    "replayed_ids": replayed_ids,
                    "skipped_ids": skipped_ids,
                    "timestamp": datetime.now(UTC).isoformat(),
                }
            )
        )
        return result
