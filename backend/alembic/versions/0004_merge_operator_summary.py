"""Optional operator summary on merge events."""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0004_merge_operator_summary"
down_revision: str | Sequence[str] | None = "0003_merge_queue_metadata"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "merge_events",
        sa.Column("operator_summary", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("merge_events", "operator_summary")
