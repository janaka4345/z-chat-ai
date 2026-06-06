"""Optional operator summary on merge events."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_merge_operator_summary"
down_revision: Union[str, Sequence[str], None] = "0003_merge_queue_metadata"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "merge_events",
        sa.Column("operator_summary", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("merge_events", "operator_summary")
