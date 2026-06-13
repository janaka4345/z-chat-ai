import pytest

from app.persistence.graph_repository import GraphRepository


@pytest.mark.asyncio
async def test_branch_keyset_pagination(db_session) -> None:
    repo = GraphRepository()

    thread, root_branch = await repo.create_thread_with_root_branch(db_session)
    await repo.add_child_branch(
        db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.a"
    )
    await repo.add_child_branch(
        db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.b"
    )
    await repo.add_child_branch(
        db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.c"
    )
    await repo.add_child_branch(
        db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.d"
    )

    page_1 = await repo.list_branches_keyset(
        db_session,
        thread_id=thread.id,
        after_created_at=None,
        after_id=None,
        limit=2,
    )
    assert len(page_1) == 2

    anchor_branch, _anchor_fork_source = page_1[-1]
    page_2 = await repo.list_branches_keyset(
        db_session,
        thread_id=thread.id,
        after_created_at=anchor_branch.created_at,
        after_id=anchor_branch.id,
        limit=2,
    )

    assert len(page_2) == 2
    assert {branch.id for branch, _ in page_1}.isdisjoint(
        {branch.id for branch, _ in page_2}
    )


@pytest.mark.asyncio
async def test_limit_rejects_over_100(db_session) -> None:
    repo = GraphRepository()
    thread, _ = await repo.create_thread_with_root_branch(db_session)

    with pytest.raises(ValueError, match="limit must be <= 100"):
        await repo.list_branches_keyset(
            db_session,
            thread_id=thread.id,
            after_created_at=None,
            after_id=None,
            limit=101,
        )
