"""Messages, fork_events, and branch stream-lock columns."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0002_messages_fork_stream"
down_revision: Union[str, Sequence[str], None] = "0001_baseline_graph"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "branches",
        sa.Column(
            "is_streaming",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "branches",
        sa.Column("stream_started_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "messages",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("content", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )
    op.create_index("ix_messages_branch_id", "messages", ["branch_id"])
    op.create_index(
        "ix_messages_branch_id_created_at",
        "messages",
        ["branch_id", "created_at"],
    )

    op.create_table(
        "fork_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "source_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_message_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("client_request_id", sa.String(length=255), nullable=False),
        sa.Column(
            "child_branch_id",
            sa.BigInteger(),
            sa.ForeignKey("branches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint(
            "owner_id",
            "source_branch_id",
            "source_message_id",
            "client_request_id",
            name="uq_fork_events_idempotency",
        ),
    )


def downgrade() -> None:
    op.drop_table("fork_events")
    op.drop_index("ix_messages_branch_id_created_at", table_name="messages")
    op.drop_index("ix_messages_branch_id", table_name="messages")
    op.drop_table("messages")
    op.drop_column("branches", "stream_started_at")
    op.drop_column("branches", "is_streaming")
