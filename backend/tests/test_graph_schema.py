import os

from sqlalchemy import inspect
from sqlalchemy.engine import create_engine

from app.models.graph import MergeEvent


def test_merge_event_has_unique_idempotency_key() -> None:
    constraints = {constraint.name for constraint in MergeEvent.__table__.constraints}
    assert "uq_merge_events_idempotency_key" in constraints


def test_graph_tables_exist_after_migration() -> None:
    engine = create_engine(os.environ["DATABASE_URL"])
    try:
        with engine.connect():
            pass
    except Exception as exc:  # pragma: no cover - env-dependent
        import pytest

        pytest.skip(f"Database unavailable for integration tests: {exc}")

    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    assert {"threads", "branches", "edges", "merge_events"}.issubset(table_names)
