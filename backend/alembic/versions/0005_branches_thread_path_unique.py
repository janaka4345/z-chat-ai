"""Add unique (thread_id, path) on branches."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0005_branches_thread_path_unique"
down_revision = "0004_merge_operator_summary"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_branches_thread_path",
        "branches",
        ["thread_id", "path"],
    )


def downgrade() -> None:
    op.drop_constraint("uq_branches_thread_path", "branches", type_="unique")
