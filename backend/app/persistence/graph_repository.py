from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import and_, bindparam, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, Edge, LtreePath, MergeEvent, Thread


class GraphRepository:
    """Graph persistence helpers. Root branches use `root` as the initial ltree path."""

    async def create_thread_with_root_branch(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID | None = None,
    ) -> tuple[Thread, Branch]:
        async with session.begin():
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
        async with session.begin():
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
        async with session.begin():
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
