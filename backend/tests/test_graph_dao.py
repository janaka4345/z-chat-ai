import pytest
from sqlalchemy import func, select

from app.models.graph import Branch, Edge, MergeEvent, Thread
from app.persistence.graph_repository import GraphRepository
from app.settings import DEFAULT_DEV_USER_ID


@pytest.mark.asyncio
async def test_round_trip_thread_branches_merge(db_session) -> None:
    repo = GraphRepository()

    thread, root_branch = await repo.create_thread_with_root_branch(db_session)
    child_branch = await repo.add_child_branch(
        db_session,
        thread_id=thread.id,
        parent_branch_id=root_branch.id,
        path="root.child1",
    )
    await repo.record_merge_event(
        db_session,
        target_branch_id=root_branch.id,
        source_branch_id=child_branch.id,
        idempotency_key="k-int-1",
    )

    thread_count = await db_session.scalar(select(func.count()).select_from(Thread))
    branch_count = await db_session.scalar(select(func.count()).select_from(Branch))
    edge_count = await db_session.scalar(select(func.count()).select_from(Edge))
    merge_event_count = await db_session.scalar(
        select(func.count()).select_from(MergeEvent)
    )

    assert thread_count == 1
    assert branch_count == 2
    assert edge_count == 1
    assert merge_event_count == 1


@pytest.mark.asyncio
async def test_transaction_rollback_on_failure(db_session) -> None:
    with pytest.raises(RuntimeError, match="forced failure"):
        async with db_session.begin():
            thread = Thread(owner_id=DEFAULT_DEV_USER_ID)
            db_session.add(thread)
            await db_session.flush()

            root_branch = Branch(
                thread_id=thread.id, parent_branch_id=None, path="root"
            )
            db_session.add(root_branch)
            await db_session.flush()

            raise RuntimeError("forced failure")

    thread_count = await db_session.scalar(select(func.count()).select_from(Thread))
    assert thread_count == 0
