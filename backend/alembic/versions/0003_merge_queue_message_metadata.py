"""Merge queue state columns and message metadata."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0003_merge_queue_message_metadata"
down_revision: Union[str, Sequence[str], None] = "0002_messages_fork_stream"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "merge_events",
        sa.Column(
            "status",
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'pending'"),
        ),
    )
    op.add_column(
        "merge_events",
        sa.Column(
            "attempt_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.add_column(
        "merge_events",
        sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "merge_events",
        sa.Column("last_error", sa.Text(), nullable=True),
    )
    op.add_column(
        "merge_events",
        sa.Column("dlq_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_merge_events_status_next_retry_at",
        "merge_events",
        ["status", "next_retry_at"],
    )

    op.add_column(
        "messages",
        sa.Column(
            "kind",
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'chat'"),
        ),
    )
    op.add_column(
        "messages",
        sa.Column("metadata_json", postgresql.JSONB(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("messages", "metadata_json")
    op.drop_column("messages", "kind")
    op.drop_index(
        "ix_merge_events_status_next_retry_at",
        table_name="merge_events",
    )
    op.drop_column("merge_events", "dlq_at")
    op.drop_column("merge_events", "last_error")
    op.drop_column("merge_events", "next_retry_at")
    op.drop_column("merge_events", "attempt_count")
    op.drop_column("merge_events", "status")
