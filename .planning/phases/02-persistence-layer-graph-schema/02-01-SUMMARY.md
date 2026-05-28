# 02-01 Summary

- Added SQLAlchemy graph models under `backend/app/models/` for `threads`, `branches`, `edges`, and `merge_events`.
- Added `Settings.async_database_url` to derive async DSNs from sync psycopg URLs.
- Initialized Alembic in `backend/` and added baseline migration `0001_baseline_graph` with `ltree`, required indexes, and idempotency uniqueness.
- Added schema tests in `backend/tests/test_graph_schema.py`.
