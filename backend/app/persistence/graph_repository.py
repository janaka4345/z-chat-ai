from __future__ import annotations

import logging
import uuid
from collections.abc import AsyncIterator, Sequence
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, or_, select, tuple_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.errors.exceptions import (
    fork_target_not_forkable,
    stream_lock_active,
    validation_error,
)
from app.models.graph import Branch, Edge, ForkEvent, MergeEvent, Message, Thread
from app.schemas.branches import BranchLayoutUpdateItem
from app.settings import DEFAULT_DEV_USER_ID, get_settings

log = logging.getLogger(__name__)


def clear_stale_stream_lock(
    branch: Branch,
    *,
    ttl_seconds: int | None = None,
    now: datetime | None = None,
) -> bool:
    """Clear a branch's stream lock if it exceeded STREAM_LOCK_TTL_SECONDS or lacks a timestamp."""
    if not branch.is_streaming:
        return False

    effective_ttl = (
        ttl_seconds
        if ttl_seconds is not None
        else get_settings().stream_lock_ttl_seconds
    )
    current_time = now if now is not None else datetime.now(UTC)
    started_at = branch.stream_started_at

    is_stale = started_at is None or (
        current_time - started_at >= timedelta(seconds=effective_ttl)
    )
    if not is_stale:
        return False

    log.warning(
        "Auto-expiring stale stream lock on branch_id=%s (stream_started_at=%s, ttl_seconds=%s)",
        branch.id,
        started_at.isoformat() if started_at is not None else None,
        effective_ttl,
    )
    branch.is_streaming = False
    branch.stream_started_at = None
    return True


@asynccontextmanager
async def _managed_transaction(session: AsyncSession) -> AsyncIterator[None]:
    if session.in_transaction():
        async with session.begin_nested():
            yield
    else:
        async with session.begin():
            yield


class GraphRepository:
    """Graph persistence helpers. Root branches use `root` as the initial ltree path."""

    async def create_thread_with_root_branch(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID | None = None,
    ) -> tuple[Thread, Branch]:
        effective_owner_id = owner_id if owner_id is not None else DEFAULT_DEV_USER_ID
        async with _managed_transaction(session):
            thread = Thread(owner_id=effective_owner_id)
            session.add(thread)
            await session.flush()

            root_branch = Branch(
                thread_id=thread.id, parent_branch_id=None, path="root"
            )
            session.add(root_branch)
            await session.flush()
            return thread, root_branch

    async def add_child_branch(
        self,
        session: AsyncSession,
        *,
        thread_id: uuid.UUID,
        parent_branch_id: int,
        path: str,
    ) -> Branch:
        async with _managed_transaction(session):
            child_branch = Branch(
                thread_id=thread_id, parent_branch_id=parent_branch_id, path=path
            )
            session.add(child_branch)
            await session.flush()

            session.add(
                Edge(parent_branch_id=parent_branch_id, child_branch_id=child_branch.id)
            )
            return child_branch

    async def record_merge_event(
        self,
        session: AsyncSession,
        *,
        target_branch_id: int,
        source_branch_id: int | None,
        idempotency_key: str,
    ) -> MergeEvent:
        event, _existing = await self.enqueue_merge_event(
            session,
            target_branch_id=target_branch_id,
            source_branch_id=source_branch_id,
            idempotency_key=idempotency_key,
        )
        return event

    async def enqueue_merge_event(
        self,
        session: AsyncSession,
        *,
        target_branch_id: int,
        source_branch_id: int,
        idempotency_key: str,
        operator_summary: str | None = None,
    ) -> tuple[MergeEvent, bool]:
        try:
            async with _managed_transaction(session):
                existing = await self._select_merge_event_by_idempotency_key(
                    session,
                    target_branch_id=target_branch_id,
                    idempotency_key=idempotency_key,
                )
                if existing is not None:
                    return existing, True

                merge_event = MergeEvent(
                    target_branch_id=target_branch_id,
                    source_branch_id=source_branch_id,
                    idempotency_key=idempotency_key,
                    status="pending",
                    attempt_count=0,
                    next_retry_at=datetime.now(UTC),
                    operator_summary=operator_summary,
                )
                session.add(merge_event)
                await session.flush()
                return merge_event, False
        except IntegrityError:
            async with _managed_transaction(session):
                return await self._load_existing_merge_event(
                    session,
                    target_branch_id=target_branch_id,
                    idempotency_key=idempotency_key,
                )

    async def _load_existing_merge_event(
        self,
        session: AsyncSession,
        *,
        target_branch_id: int,
        idempotency_key: str,
    ) -> tuple[MergeEvent, bool]:
        existing = await self._select_merge_event_by_idempotency_key(
            session,
            target_branch_id=target_branch_id,
            idempotency_key=idempotency_key,
        )
        if existing is None:
            raise validation_error(
                message="Merge idempotency conflict without existing event"
            )
        return existing, True

    async def _select_merge_event_by_idempotency_key(
        self,
        session: AsyncSession,
        *,
        target_branch_id: int,
        idempotency_key: str,
    ) -> MergeEvent | None:
        stmt = select(MergeEvent).where(
            MergeEvent.target_branch_id == target_branch_id,
            MergeEvent.idempotency_key == idempotency_key,
        )
        return (await session.execute(stmt)).scalar_one_or_none()

    async def get_canonical_pending_merges_for_parent(
        self,
        session: AsyncSession,
        parent_branch_id: int,
    ) -> list[MergeEvent]:
        stmt = (
            select(MergeEvent)
            .where(
                MergeEvent.target_branch_id == parent_branch_id,
                MergeEvent.status == "pending",
            )
            .order_by(MergeEvent.created_at.asc(), MergeEvent.id.asc())
        )
        return list((await session.execute(stmt)).scalars().all())

    async def fetch_parent_branch_ids_with_due_merges(
        self,
        session: AsyncSession,
        *,
        now: datetime,
    ) -> list[int]:
        stmt = (
            select(MergeEvent.target_branch_id)
            .where(
                MergeEvent.status == "pending",
                or_(
                    MergeEvent.next_retry_at.is_(None),
                    MergeEvent.next_retry_at <= now,
                ),
            )
            .distinct()
            .order_by(MergeEvent.target_branch_id.asc())
        )
        return list((await session.execute(stmt)).scalars().all())

    async def fetch_head_due_merge_for_parent(
        self,
        session: AsyncSession,
        *,
        parent_branch_id: int,
        now: datetime,
    ) -> MergeEvent | None:
        stmt = (
            select(MergeEvent)
            .where(
                MergeEvent.target_branch_id == parent_branch_id,
                MergeEvent.status == "pending",
            )
            .order_by(MergeEvent.created_at.asc(), MergeEvent.id.asc())
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        head = (await session.execute(stmt)).scalar_one_or_none()
        if head is None:
            return None
        if head.next_retry_at is not None and head.next_retry_at > now:
            return None
        return head

    async def merge_block_exists_for_event(
        self,
        session: AsyncSession,
        *,
        target_branch_id: int,
        merge_event_id: int,
    ) -> bool:
        stmt = (
            select(Message.id)
            .where(
                Message.branch_id == target_branch_id,
                Message.kind == "merge_block",
                Message.metadata_json.contains({"merge_event_id": merge_event_id}),
            )
            .limit(1)
        )
        return (await session.execute(stmt)).scalar_one_or_none() is not None

    async def apply_merge_block(
        self,
        session: AsyncSession,
        merge_event: MergeEvent,
        *,
        summary_override: str | None = None,
    ) -> Message | None:
        """Append structured merge_block to parent transcript; idempotent per event id."""
        async with _managed_transaction(session):
            if await self.merge_block_exists_for_event(
                session,
                target_branch_id=merge_event.target_branch_id,
                merge_event_id=merge_event.id,
            ):
                return None

            target_branch = await session.get(Branch, merge_event.target_branch_id)
            if target_branch is None:
                raise validation_error(message="Target branch not found")

            source_branch_id = merge_event.source_branch_id
            if source_branch_id is None:
                raise validation_error(message="Merge event missing source branch")

            source_branch = await session.get(Branch, source_branch_id)
            if source_branch is None:
                raise validation_error(message="Source branch not found")

            if target_branch.is_streaming:
                clear_stale_stream_lock(target_branch)
            if source_branch.is_streaming:
                clear_stale_stream_lock(source_branch)
            if target_branch.is_streaming or source_branch.is_streaming:
                locked = target_branch if target_branch.is_streaming else source_branch
                raise stream_lock_active(locked)

            merged_at = datetime.now(UTC)
            metadata = {
                "source_branch_id": source_branch.id,
                "source_branch_path": str(source_branch.path),
                "merged_at": merged_at.isoformat(),
                "merge_event_id": merge_event.id,
            }

            effective_summary = summary_override or merge_event.operator_summary
            if effective_summary is not None:
                content = effective_summary
            else:
                source_messages = await self.load_messages_for_branches(
                    session,
                    [source_branch.id],
                )
                content = self._build_merge_summary_content(
                    source_branch,
                    source_messages,
                )

            return await self.create_message(
                session,
                branch_id=target_branch.id,
                role="system",
                content=content,
                kind="merge_block",
                metadata_json=metadata,
            )

    @staticmethod
    def _build_merge_summary_content(
        source_branch: Branch,
        messages: list[Message],
    ) -> str:
        lines = [f"Merged insights from branch `{source_branch.path}`:"]
        for message in messages:
            if message.role not in ("assistant", "user") or not message.content:
                continue
            preview = message.content
            if len(preview) > 240:
                preview = f"{preview[:240]}..."
            lines.append(f"- **{message.role}**: {preview}")
        if len(lines) == 1:
            lines.append("- _(no messages on source branch)_")
        return "\n".join(lines)

    async def mark_merge_succeeded(
        self,
        session: AsyncSession,
        merge_event: MergeEvent,
    ) -> None:
        async with _managed_transaction(session):
            merge_event.status = "succeeded"
            merge_event.last_error = None
            merge_event.next_retry_at = None

    async def mark_merge_retry_or_dlq(
        self,
        session: AsyncSession,
        merge_event: MergeEvent,
        *,
        error_message: str,
        max_attempts: int,
        retry_base_seconds: int,
    ) -> None:
        async with _managed_transaction(session):
            merge_event.attempt_count += 1
            merge_event.last_error = error_message
            if merge_event.attempt_count >= max_attempts:
                merge_event.status = "dlq"
                merge_event.dlq_at = datetime.now(UTC)
                merge_event.next_retry_at = None
            else:
                delay_seconds = retry_base_seconds * (
                    2 ** (merge_event.attempt_count - 1)
                )
                merge_event.next_retry_at = datetime.now(UTC) + timedelta(
                    seconds=delay_seconds
                )

    async def list_dlq_merge_events(
        self,
        session: AsyncSession,
        *,
        limit: int = 100,
    ) -> list[MergeEvent]:
        if limit < 1 or limit > 500:
            raise ValueError("limit must be between 1 and 500")
        stmt = (
            select(MergeEvent)
            .where(MergeEvent.status == "dlq")
            .order_by(MergeEvent.dlq_at.desc().nullslast(), MergeEvent.id.desc())
            .limit(limit)
        )
        return list((await session.execute(stmt)).scalars().all())

    async def list_pending_merge_events(
        self,
        session: AsyncSession,
        *,
        limit: int = 100,
    ) -> list[MergeEvent]:
        if limit < 1 or limit > 500:
            raise ValueError("limit must be between 1 and 500")
        stmt = (
            select(MergeEvent)
            .where(MergeEvent.status == "pending")
            .order_by(
                MergeEvent.next_retry_at.asc().nullsfirst(),
                MergeEvent.created_at.asc(),
                MergeEvent.id.asc(),
            )
            .limit(limit)
        )
        return list((await session.execute(stmt)).scalars().all())

    async def list_threads_keyset(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID,
        after_created_at: datetime | None,
        after_id: uuid.UUID | None,
        limit: int,
    ) -> list[Thread]:
        if limit > 100:
            raise ValueError("limit must be <= 100")
        if limit < 1:
            raise ValueError("limit must be >= 1")

        stmt = (
            select(Thread)
            .where(Thread.owner_id == owner_id)
            .order_by(Thread.created_at.desc(), Thread.id.desc())
            .limit(limit)
        )

        if after_created_at is not None or after_id is not None:
            if after_created_at is None or after_id is None:
                raise ValueError(
                    "after_created_at and after_id must be provided together"
                )

            anchor_stmt = select(Thread).where(
                and_(Thread.owner_id == owner_id, Thread.id == after_id),
            )
            anchor_row = (await session.execute(anchor_stmt)).scalar_one_or_none()
            if anchor_row is None:
                raise ValueError("thread cursor anchor not found")
            if anchor_row.created_at != after_created_at:
                raise ValueError("thread cursor anchor not found")

            stmt = stmt.where(
                tuple_(Thread.created_at, Thread.id)
                < tuple_(after_created_at, after_id)
            )

        result = await session.execute(stmt)
        return list(result.scalars().all())

    async def list_messages_keyset(
        self,
        session: AsyncSession,
        *,
        branch_id: int,
        after_created_at: datetime | None = None,
        after_id: uuid.UUID | None = None,
        before_created_at: datetime | None = None,
        before_id: uuid.UUID | None = None,
        order: str = "asc",
        limit: int = 50,
    ) -> list[Message]:
        if limit > 100:
            raise ValueError("limit must be <= 100")
        if limit < 1:
            raise ValueError("limit must be >= 1")
        if order not in ("asc", "desc"):
            raise ValueError("order must be 'asc' or 'desc'")
        if (after_created_at is not None or after_id is not None) and (
            before_created_at is not None or before_id is not None
        ):
            raise ValueError(
                "Cannot combine after_* and before_* cursors in the same request"
            )

        use_desc = order == "desc" or (
            before_created_at is not None or before_id is not None
        )
        stmt = (
            select(Message)
            .where(Message.branch_id == branch_id)
            .order_by(
                Message.created_at.desc() if use_desc else Message.created_at.asc(),
                Message.id.desc() if use_desc else Message.id.asc(),
            )
            .limit(limit)
        )

        if after_created_at is not None or after_id is not None:
            if after_created_at is None or after_id is None:
                raise ValueError(
                    "after_created_at and after_id must be provided together"
                )

            anchor_stmt = select(Message).where(
                and_(Message.branch_id == branch_id, Message.id == after_id),
            )
            anchor_row = (await session.execute(anchor_stmt)).scalar_one_or_none()
            if anchor_row is None or anchor_row.created_at != after_created_at:
                raise ValueError("message cursor anchor not found")

            stmt = stmt.where(
                tuple_(Message.created_at, Message.id)
                > tuple_(after_created_at, after_id)
            )
        elif before_created_at is not None or before_id is not None:
            if before_created_at is None or before_id is None:
                raise ValueError(
                    "before_created_at and before_id must be provided together"
                )

            anchor_stmt = select(Message).where(
                and_(Message.branch_id == branch_id, Message.id == before_id),
            )
            anchor_row = (await session.execute(anchor_stmt)).scalar_one_or_none()
            if anchor_row is None or anchor_row.created_at != before_created_at:
                raise ValueError("message cursor anchor not found")

            stmt = stmt.where(
                tuple_(Message.created_at, Message.id)
                < tuple_(before_created_at, before_id)
            )

        result = await session.execute(stmt)
        return list(result.scalars().all())

    async def get_merge_event_for_owner(
        self,
        session: AsyncSession,
        *,
        merge_event_id: int,
        owner_id: uuid.UUID,
    ) -> MergeEvent | None:
        stmt = (
            select(MergeEvent)
            .join(Branch, MergeEvent.target_branch_id == Branch.id)
            .join(Thread, Branch.thread_id == Thread.id)
            .where(
                MergeEvent.id == merge_event_id,
                Thread.owner_id == owner_id,
            )
        )
        return (await session.execute(stmt)).scalar_one_or_none()

    async def list_branches_keyset(
        self,
        session: AsyncSession,
        *,
        thread_id: uuid.UUID,
        after_created_at: datetime | None,
        after_id: int | None,
        limit: int,
    ) -> list[tuple[Branch, uuid.UUID | None]]:
        if limit > 100:
            raise ValueError("limit must be <= 100")
        if limit < 1:
            raise ValueError("limit must be >= 1")

        stmt = (
            select(Branch, ForkEvent.source_message_id)
            .outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)
            .where(Branch.thread_id == thread_id)
            .order_by(Branch.created_at.asc(), Branch.id.asc())
            .limit(limit)
        )

        if after_created_at is not None or after_id is not None:
            if after_created_at is None or after_id is None:
                raise ValueError(
                    "after_created_at and after_id must be provided together"
                )

            anchor_stmt = select(Branch).where(
                and_(Branch.thread_id == thread_id, Branch.id == after_id),
            )
            anchor_row = (await session.execute(anchor_stmt)).scalar_one_or_none()
            if anchor_row is None:
                raise ValueError("branch cursor anchor not found")
            if anchor_row.created_at != after_created_at:
                raise ValueError("branch cursor anchor not found")

            stmt = stmt.where(
                tuple_(Branch.created_at, Branch.id)
                > tuple_(after_created_at, after_id)
            )

        result = await session.execute(stmt)
        return list(result.all())

    async def update_branches_layout(
        self,
        session: AsyncSession,
        *,
        thread_id: uuid.UUID,
        updates: Sequence[BranchLayoutUpdateItem],
    ) -> list[tuple[Branch, uuid.UUID | None]]:
        """Atomically persist layout coordinates/dimensions for branches in a thread."""
        async with _managed_transaction(session):
            updates_by_id = {item.branch_id: item for item in updates}
            stmt = (
                select(Branch, ForkEvent.source_message_id)
                .outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)
                .where(
                    Branch.thread_id == thread_id,
                    Branch.id.in_(list(updates_by_id.keys())),
                )
                .order_by(Branch.created_at.asc(), Branch.id.asc())
            )
            rows = list((await session.execute(stmt)).all())
            found_ids = {branch.id for branch, _ in rows}
            missing_ids = sorted(set(updates_by_id.keys()) - found_ids)
            if missing_ids:
                raise validation_error(
                    message="One or more branches do not belong to this thread",
                    details={"missing_branch_ids": missing_ids},
                )

            for branch, _ in rows:
                item = updates_by_id[branch.id]
                branch.pos_x = item.pos_x
                branch.pos_y = item.pos_y
                if item.width is not None:
                    branch.width = item.width
                if item.height is not None:
                    branch.height = item.height

            await session.flush()
            return rows

    async def fork_from_message(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID,
        source_branch_id: int,
        source_message_id: uuid.UUID,
        client_request_id: str,
    ) -> tuple[Branch, bool]:
        """Fork a child branch from a message inside one transaction.

        Child ltree paths use ``{parent.path}.child{n}`` where *n* is the count
        of existing direct children plus one (1-based sibling index).
        """
        try:
            async with _managed_transaction(session):
                existing_event = await self._select_fork_event(
                    session,
                    owner_id=owner_id,
                    source_branch_id=source_branch_id,
                    source_message_id=source_message_id,
                    client_request_id=client_request_id,
                )
                if existing_event is not None:
                    child = await session.get(Branch, existing_event.child_branch_id)
                    if child is None:
                        raise validation_error(
                            message="Fork event references missing child branch"
                        )
                    return child, True

                source_stmt = (
                    select(Branch)
                    .where(Branch.id == source_branch_id)
                    .with_for_update()
                )
                source_branch = (
                    await session.execute(source_stmt)
                ).scalar_one_or_none()
                if source_branch is None:
                    raise validation_error(message="Source branch not found")

                if source_branch.is_streaming:
                    clear_stale_stream_lock(source_branch)
                if source_branch.is_streaming:
                    raise stream_lock_active(source_branch)

                message = await session.get(Message, source_message_id)
                if message is None:
                    raise validation_error(
                        message="Message not found",
                        details={"source_message_id": str(source_message_id)},
                    )
                if message.branch_id != source_branch_id:
                    raise validation_error(
                        message="Message does not belong to source branch",
                        details={
                            "source_message_id": str(source_message_id),
                            "source_branch_id": source_branch_id,
                        },
                    )
                if message.role == "user":
                    raise fork_target_not_forkable()
                if message.role not in ("assistant", "system"):
                    raise fork_target_not_forkable()

                # Lock sibling rows so concurrent forks cannot read the same child index.
                await session.execute(
                    select(Branch.id)
                    .where(Branch.parent_branch_id == source_branch_id)
                    .with_for_update()
                )
                child_count_stmt = (
                    select(func.count())
                    .select_from(Branch)
                    .where(Branch.parent_branch_id == source_branch_id)
                )
                child_count = (await session.execute(child_count_stmt)).scalar_one()
                child_path = f"{source_branch.path}.child{child_count + 1}"

                child_branch = Branch(
                    thread_id=source_branch.thread_id,
                    parent_branch_id=source_branch_id,
                    path=child_path,
                )
                session.add(child_branch)
                await session.flush()

                session.add(
                    Edge(
                        parent_branch_id=source_branch_id,
                        child_branch_id=child_branch.id,
                    )
                )
                session.add(
                    ForkEvent(
                        owner_id=owner_id,
                        source_branch_id=source_branch_id,
                        source_message_id=source_message_id,
                        client_request_id=client_request_id,
                        child_branch_id=child_branch.id,
                    )
                )
                await session.flush()
                return child_branch, False
        except IntegrityError:
            async with _managed_transaction(session):
                return await self._load_existing_fork(
                    session,
                    owner_id=owner_id,
                    source_branch_id=source_branch_id,
                    source_message_id=source_message_id,
                    client_request_id=client_request_id,
                )

    async def _load_existing_fork(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID,
        source_branch_id: int,
        source_message_id: uuid.UUID,
        client_request_id: str,
    ) -> tuple[Branch, bool]:
        existing_event = await self._select_fork_event(
            session,
            owner_id=owner_id,
            source_branch_id=source_branch_id,
            source_message_id=source_message_id,
            client_request_id=client_request_id,
        )
        if existing_event is None:
            raise validation_error(message="Fork idempotency conflict without existing event")
        child = await session.get(Branch, existing_event.child_branch_id)
        if child is None:
            raise validation_error(message="Fork event references missing child branch")
        return child, True

    async def _select_fork_event(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID,
        source_branch_id: int,
        source_message_id: uuid.UUID,
        client_request_id: str,
    ) -> ForkEvent | None:
        stmt = select(ForkEvent).where(
            ForkEvent.owner_id == owner_id,
            ForkEvent.source_branch_id == source_branch_id,
            ForkEvent.source_message_id == source_message_id,
            ForkEvent.client_request_id == client_request_id,
        )
        return (await session.execute(stmt)).scalar_one_or_none()

    async def load_branch_ancestry_chain(
        self,
        session: AsyncSession,
        branch_id: int,
    ) -> list[Branch]:
        """Load full root → leaf ancestry in a single indexed LTREE query."""
        target = aliased(Branch)
        stmt = (
            select(Branch)
            .join(target, Branch.thread_id == target.thread_id)
            .where(
                target.id == branch_id,
                Branch.path.op("@>")(target.path),
            )
            .order_by(func.nlevel(Branch.path).asc())
        )
        return list((await session.execute(stmt)).scalars().all())

    async def load_messages_for_branches(
        self,
        session: AsyncSession,
        branch_ids: list[int],
    ) -> list[Message]:
        if not branch_ids:
            return []

        stmt = select(Message).where(Message.branch_id.in_(branch_ids))
        result = await session.execute(stmt)
        messages = list(result.scalars().all())
        branch_order = {branch_id: index for index, branch_id in enumerate(branch_ids)}
        messages.sort(
            key=lambda message: (
                branch_order[message.branch_id],
                message.created_at,
                str(message.id),
            )
        )
        return messages

    async def create_message(
        self,
        session: AsyncSession,
        *,
        branch_id: int,
        role: str,
        content: str,
        kind: str = "chat",
        metadata_json: dict | None = None,
    ) -> Message:
        async with _managed_transaction(session):
            message = Message(
                branch_id=branch_id,
                role=role,
                content=content,
                kind=kind,
                metadata_json=metadata_json,
            )
            session.add(message)
            await session.flush()
            return message
