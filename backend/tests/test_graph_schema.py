import os
from pathlib import Path

from alembic.config import Config
from sqlalchemy import inspect
from sqlalchemy.engine import create_engine

from alembic import command
from app.models.graph import Branch, ForkEvent, MergeEvent, Message


def _alembic_config() -> Config:
    return Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))


def test_merge_event_has_unique_idempotency_key() -> None:
    constraints = {constraint.name for constraint in MergeEvent.__table__.constraints}
    assert "uq_merge_events_target_idempotency_key" in constraints


def test_fork_event_has_idempotency_constraint() -> None:
    constraints = {constraint.name for constraint in ForkEvent.__table__.constraints}
    assert "uq_fork_events_idempotency" in constraints


def test_message_and_branch_stream_columns_in_metadata() -> None:
    assert Message.__tablename__ == "messages"
    assert "is_streaming" in Branch.__table__.columns
    assert "stream_started_at" in Branch.__table__.columns
    for col_name in ("pos_x", "pos_y", "width", "height"):
        assert col_name in Branch.__table__.columns
        assert Branch.__table__.columns[col_name].nullable is True
    index_names = {index.name for index in Message.__table__.indexes}
    assert "ix_messages_branch_id_created_at" in index_names


def test_graph_tables_exist_after_migration() -> None:
    engine = create_engine(os.environ["DATABASE_URL"])
    try:
        with engine.connect():
            pass
    except Exception as exc:  # noqa: BLE001  # pragma: no cover - env-dependent
        import pytest

        pytest.skip(f"Database unavailable for integration tests: {exc}")

    command.upgrade(_alembic_config(), "head")

    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    assert {
        "threads",
        "branches",
        "edges",
        "merge_events",
        "messages",
        "fork_events",
    }.issubset(table_names)

    branch_columns = {col["name"]: col for col in inspector.get_columns("branches")}
    assert {
        "is_streaming",
        "stream_started_at",
        "pos_x",
        "pos_y",
        "width",
        "height",
    }.issubset(branch_columns.keys())
    for col_name in ("pos_x", "pos_y", "width", "height"):
        assert branch_columns[col_name]["nullable"] is True
