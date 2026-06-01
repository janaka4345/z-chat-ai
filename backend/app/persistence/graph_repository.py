from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime

from sqlalchemy import and_, bindparam, func, select, tuple_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors.exceptions import (
    fork_target_not_forkable,
    stream_lock_active,
    validation_error,
)
from app.models.graph import Branch, Edge, ForkEvent, LtreePath, MergeEvent, Message, Thread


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
        async with _managed_transaction(session):
            thread = Thread(owner_id=owner_id)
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
        async with _managed_transaction(session):
            merge_event = MergeEvent(
                target_branch_id=target_branch_id,
                source_branch_id=source_branch_id,
                idempotency_key=idempotency_key,
            )
            session.add(merge_event)
            await session.flush()
            return merge_event

    async def list_branches_keyset(
        self,
        session: AsyncSession,
        *,
        thread_id: uuid.UUID,
        after_created_at: datetime | None,
        after_id: int | None,
        limit: int,
    ) -> list[Branch]:
        if limit > 100:
            raise ValueError("limit must be <= 100")
        if limit < 1:
            raise ValueError("limit must be >= 1")

        stmt = (
            select(Branch)
            .where(Branch.thread_id == thread_id)
            .order_by(Branch.path.asc(), Branch.id.asc())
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

            anchor_path = bindparam(
                "anchor_path",
                value=anchor_row.path,
                type_=LtreePath(),
            )
            anchor_branch_id = bindparam(
                "anchor_branch_id",
                value=anchor_row.id,
            )
            stmt = stmt.where(
                tuple_(Branch.path, Branch.id) > tuple_(anchor_path, anchor_branch_id)
            )

        result = await session.execute(stmt)
        return list(result.scalars().all())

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
        """Walk parent_branch_id from branch to root; returns root → leaf order."""
        chain: list[Branch] = []
        current_id: int | None = branch_id
        while current_id is not None:
            branch = await session.get(Branch, current_id)
            if branch is None:
                break
            chain.append(branch)
            current_id = branch.parent_branch_id
        chain.reverse()
        return chain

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
