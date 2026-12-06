"""Add nullable spatial layout columns to branches."""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "0006_branch_layout_columns"
down_revision = "0005_branches_thread_path_unique"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("branches", sa.Column("pos_x", sa.Float(), nullable=True))
    op.add_column("branches", sa.Column("pos_y", sa.Float(), nullable=True))
    op.add_column("branches", sa.Column("width", sa.Float(), nullable=True))
    op.add_column("branches", sa.Column("height", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("branches", "height")
    op.drop_column("branches", "width")
    op.drop_column("branches", "pos_y")
    op.drop_column("branches", "pos_x")
