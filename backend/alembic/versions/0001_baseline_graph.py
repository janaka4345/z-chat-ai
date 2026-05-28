"""Baseline graph schema."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0001_baseline_graph"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


class LtreeType(sa.types.UserDefinedType):
    cache_ok = True

    def get_col_spec(self, **kw: object) -> str:
        return "LTREE"


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS ltree")
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")

    op.create_table(
        "threads",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "branches",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "thread_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("threads.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "parent_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("path", LtreeType(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "edges",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "parent_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "child_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.UniqueConstraint(
            "parent_branch_id", "child_branch_id", name="uq_edges_parent_child"
        ),
    )

    op.create_table(
        "merge_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "target_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "source_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("idempotency_key", sa.String(length=255), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint("idempotency_key", name="uq_merge_events_idempotency_key"),
    )

    op.create_index("ix_branches_thread_id", "branches", ["thread_id"])
    op.create_index("ix_branches_parent_branch_id", "branches", ["parent_branch_id"])
    op.create_index("ix_edges_parent_branch_id", "edges", ["parent_branch_id"])
    op.create_index(
        "ix_merge_events_target_branch_id", "merge_events", ["target_branch_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_merge_events_target_branch_id", table_name="merge_events")
    op.drop_index("ix_edges_parent_branch_id", table_name="edges")
    op.drop_index("ix_branches_parent_branch_id", table_name="branches")
    op.drop_index("ix_branches_thread_id", table_name="branches")
    op.drop_table("merge_events")
    op.drop_table("edges")
    op.drop_table("branches")
    op.drop_table("threads")
