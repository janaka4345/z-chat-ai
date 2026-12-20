from __future__ import annotations

from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, ForkEvent, MergeEvent, Message, Thread
from app.persistence.graph_repository import GraphRepository
from tests.conftest import NON_OWNER_USER_ID, OWNER_USER_ID, seed_branch_chain


def test_orm_schema_integrity_constraints_and_indexes() -> None:
    assert Thread.__table__.c.owner_id.nullable is False
    assert isinstance(Message.__table__.c.metadata_json.type, postgresql.JSONB)

    fork_fks = list(ForkEvent.__table__.c.source_message_id.foreign_keys)
    assert len(fork_fks) == 1
    assert fork_fks[0].column.table.name == "messages"
    assert fork_fks[0].column.name == "id"
    assert fork_fks[0].ondelete == "CASCADE"

    merge_unique_cols = [
        tuple(col.name for col in constraint.columns)
        for constraint in MergeEvent.__table__.constraints
        if constraint.name == "uq_merge_events_target_idempotency_key"
    ]
    assert merge_unique_cols == [("target_branch_id", "idempotency_key")]

    gist_indexes = [
        idx for idx in Branch.__table__.indexes if idx.name == "ix_branches_path_gist"
    ]
    assert len(gist_indexes) == 1
    assert gist_indexes[0].dialect_options["postgresql"]["using"] == "gist"


def test_alembic_single_head_at_0007() -> None:
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["0007_schema_integrity_indexes"]


async def test_load_branch_ancestry_chain_compiles_single_ltree_query() -> None:
    captured_sql: list[str] = []

    class _RecordingSession:
        async def execute(self, stmt: Any) -> Any:
            compiled = str(
                stmt.compile(
                    dialect=postgresql.dialect(),
                    compile_kwargs={"literal_binds": True},
                )
            )
            captured_sql.append(compiled)

            class _Result:
                def scalars(self) -> Any:
                    class _Scalars:
                        def all(self) -> list[Any]:
                            return []

                    return _Scalars()

            return _Result()

    repo = GraphRepository()
    result = await repo.load_branch_ancestry_chain(_RecordingSession(), 42)  # type: ignore[arg-type]
    assert result == []
    assert len(captured_sql) == 1
    sql = captured_sql[0]
    assert "@>" in sql
    assert "nlevel(" in sql


async def test_merge_block_exists_compiles_sql_jsonb_predicate() -> None:
    captured_sql: list[str] = []

    class _RecordingSession:
        async def execute(self, stmt: Any) -> Any:
            compiled = str(stmt.compile(dialect=postgresql.dialect()))
            captured_sql.append(compiled)

            class _Result:
                def scalar_one_or_none(self) -> None:
                    return None

            return _Result()

    repo = GraphRepository()
    exists = await repo.merge_block_exists_for_event(
        _RecordingSession(),  # type: ignore[arg-type]
        target_branch_id=1,
        merge_event_id=99,
    )
    assert exists is False
    assert len(captured_sql) == 1
    sql = captured_sql[0]
    assert "@>" in sql
    assert "metadata_json" in sql


async def test_scoped_merge_idempotency_across_tenants(
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _t1, b1_chain, _m1 = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    _t2, b2_chain, _m2 = await seed_branch_chain(
        db_session, owner_id=NON_OWNER_USER_ID, depth=2
    )

    ev1, existing1 = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=b1_chain[0].id,
        source_branch_id=b1_chain[1].id,
        idempotency_key="shared-key-1",
    )
    ev2, existing2 = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=b2_chain[0].id,
        source_branch_id=b2_chain[1].id,
        idempotency_key="shared-key-1",
    )
    ev1_dup, existing1_dup = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=b1_chain[0].id,
        source_branch_id=b1_chain[1].id,
        idempotency_key="shared-key-1",
    )

    assert existing1 is False
    assert existing2 is False
    assert ev1.id != ev2.id
    assert existing1_dup is True
    assert ev1_dup.id == ev1.id


async def test_ltree_ancestry_chain_order_in_postgres(
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=4
    )
    chain = await repo.load_branch_ancestry_chain(db_session, branches[-1].id)
    assert [b.id for b in chain] == [b.id for b in branches]


async def test_sql_jsonb_merge_block_dedup_in_postgres(
    db_session: AsyncSession,
) -> None:
    repo = GraphRepository()
    _thread, branches, _messages = await seed_branch_chain(
        db_session, owner_id=OWNER_USER_ID, depth=2
    )
    event, _ = await repo.enqueue_merge_event(
        db_session,
        target_branch_id=branches[0].id,
        source_branch_id=branches[1].id,
        idempotency_key="jsonb-dedup-test",
    )
    assert (
        await repo.merge_block_exists_for_event(
            db_session,
            target_branch_id=branches[0].id,
            merge_event_id=event.id,
        )
        is False
    )
    block = await repo.apply_merge_block(db_session, event)
    assert block is not None
    assert (
        await repo.merge_block_exists_for_event(
            db_session,
            target_branch_id=branches[0].id,
            merge_event_id=event.id,
        )
        is True
    )
