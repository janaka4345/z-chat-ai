"""Tighten schema integrity, scope merge idempotency per target branch, and add GiST path index."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0007_schema_integrity_indexes"
down_revision: str | Sequence[str] | None = "0006_branch_layout_columns"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

DEFAULT_BACKFILL_OWNER_ID = "00000000-0000-4000-8000-000000000001"


def upgrade() -> None:
    # 1. Scope merge_events idempotency uniqueness to (target_branch_id, idempotency_key).
    op.drop_constraint(
        "uq_merge_events_idempotency_key",
        "merge_events",
        type_="unique",
    )
    op.create_unique_constraint(
        "uq_merge_events_target_idempotency_key",
        "merge_events",
        ["target_branch_id", "idempotency_key"],
    )

    # 2. Backfill NULL threads.owner_id before enforcing NOT NULL.
    op.execute(
        sa.text(
            "UPDATE threads SET owner_id = CAST(:default_owner_id AS uuid) "
            "WHERE owner_id IS NULL"
        ).bindparams(default_owner_id=DEFAULT_BACKFILL_OWNER_ID)
    )
    op.alter_column("threads", "owner_id", nullable=False)

    # 3. Remove orphaned fork_events and enforce cascading FK to messages.id.
    op.execute(
        sa.text(
            "DELETE FROM fork_events "
            "WHERE source_message_id NOT IN (SELECT id FROM messages)"
        )
    )
    op.create_foreign_key(
        "fk_fork_events_source_message_id_messages",
        "fork_events",
        "messages",
        ["source_message_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # 4. Add GiST index on branches.path for LTREE ancestor/descendant lookups.
    op.create_index(
        "ix_branches_path_gist",
        "branches",
        ["path"],
        postgresql_using="gist",
    )


def downgrade() -> None:
    op.drop_index("ix_branches_path_gist", table_name="branches")
    op.drop_constraint(
        "fk_fork_events_source_message_id_messages",
        "fork_events",
        type_="foreignkey",
    )
    op.alter_column("threads", "owner_id", nullable=True)
    op.drop_constraint(
        "uq_merge_events_target_idempotency_key",
        "merge_events",
        type_="unique",
    )
    op.create_unique_constraint(
        "uq_merge_events_idempotency_key",
        "merge_events",
        ["idempotency_key"],
    )
