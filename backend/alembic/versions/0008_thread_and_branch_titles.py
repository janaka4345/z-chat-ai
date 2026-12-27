"""Add nullable title columns to threads and branches with first-message backfill."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0008_thread_and_branch_titles"
down_revision: str | Sequence[str] | None = "0007_schema_integrity_indexes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "threads",
        sa.Column("title", sa.String(length=160), nullable=True),
    )
    op.add_column(
        "branches",
        sa.Column("title", sa.String(length=160), nullable=True),
    )

    op.execute(
        sa.text(
            """
            UPDATE branches AS b
            SET title = LEFT(BTRIM(REGEXP_REPLACE(first_msg.content, '\\s+', ' ', 'g')), 80)
            FROM (
                SELECT DISTINCT ON (m.branch_id)
                    m.branch_id,
                    m.content
                FROM messages AS m
                WHERE m.role = 'user'
                  AND m.content IS NOT NULL
                  AND BTRIM(m.content) <> ''
                ORDER BY m.branch_id, m.created_at ASC, m.id ASC
            ) AS first_msg
            WHERE b.id = first_msg.branch_id
              AND b.title IS NULL
            """
        )
    )

    op.execute(
        sa.text(
            """
            UPDATE threads AS t
            SET title = b.title
            FROM branches AS b
            WHERE b.thread_id = t.id
              AND b.path = 'root'::ltree
              AND b.title IS NOT NULL
              AND t.title IS NULL
            """
        )
    )


def downgrade() -> None:
    op.drop_column("branches", "title")
    op.drop_column("threads", "title")
