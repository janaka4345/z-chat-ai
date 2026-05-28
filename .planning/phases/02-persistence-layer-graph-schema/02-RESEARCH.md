# Phase 2 — Technical Research: Persistence Layer (Graph Schema)

**Phase:** 2 — Persistence Layer (Graph Schema)  
**Date:** 2026-05-10 (refreshed: `--research` pass)  
**Question answered:** What do we need to know to PLAN and IMPLEMENT this phase well?

## Executive summary (refreshed)

- **Async app vs sync migrations:** Keep **FastAPI + runtime DB access on `AsyncEngine` + `AsyncSession`** (**D-02**). Keep **Alembic `env.py` on a synchronous `Engine`** driven by the existing **`postgresql+psycopg://`** `DATABASE_URL` — this is the common, low-friction pattern: migrations are short-lived CLI processes; mixing `asyncio.run()` inside Alembic is unnecessary unless the team standardizes on async migrations later.
- **URL mapping:** For runtime async SQLAlchemy, use **`postgresql+psycopg_async://`** with the same user/host/db/password as sync URL. Implement **`Settings.async_database_url`** as a pure transform: replace scheme `postgresql+psycopg://` → `postgresql+psycopg_async://`; pass through if already async; reject unknown schemes loudly in dev.
- **Lifespan migration:** Phase 1 uses **`create_engine`** + **`app.state.engine`**. Phase 2 replaces with **`create_async_engine`** + **`app.state.async_engine`** (and optionally `app.state.async_session_factory`). **Remove the sync engine** from lifespan to avoid two stacks; `/healthz` can stay sync **or** gain an async health path later — not required for DATA-01..04 if DB ping uses `await conn.execute(text("SELECT 1"))` inside lifespan only.
- **ltree:** `CREATE EXTENSION IF NOT EXISTS ltree` before `branches.path` DDL. SQLAlchemy: **`UserDefinedType`** / **`TypeDecorator`** for Python `str` ↔ SQL `LTREE`. **Path rules:** labels are alphanumerics + `_`; max label length 1000 chars; materialized path convention is **implementer discretion (D-07)** but must be **documented** (e.g. `1`, `1.2`, `1.2.3` style under thread root).
- **UUID default:** Prefer **`gen_random_uuid()`** (built-in from PostgreSQL 13+) for `threads.id` — no `uuid-ossp` extension required.
- **Hand-written baseline:** Required for deterministic extension order, `LTREE` column type, and exact **DATA-02** index set; autogenerate is a secondary tool at most for diffing, not the source of truth.
- **Transactions:** `async with session.begin():` for multi-statement graph mutations; tests assert **no partial rows** after injected failure (rollback).
- **Keyset listing (D-03 + D-04):** Public cursor remains **`after_created_at` + `after_id`**; resolve anchor row; continue in **tree order** using **`(path, id)`** comparison in SQL (ltree operators / tuple logic) so sort order matches **D-04** while the API stays **D-03**.

## SQLAlchemy 2.0 + asyncio

- Declarative: **`DeclarativeBase`**, **`Mapped[]`**, **`mapped_column()`**; relationships use **`relationship()`** with **`foreign_keys=`** when self-FK on `branches`.
- Session: **`async_sessionmaker(engine, expire_on_commit=False)`** is typical for API use.
- Avoid **`session.commit()`** scattered in repositories if `begin()` context owns the transaction boundary — pick one style and document it.

## Alembic specifics

- **`alembic.ini`:** `script_location = alembic`, `prepend_sys_path = .` so `app.models` imports work from `backend/`.
- **`env.py`:** `target_metadata = Base.metadata`; synchronous `connectable` from `config.get_main_option("sqlalchemy.url")` or env override.
- **Revision file:** single `0001_*` baseline; `downgrade()` drops tables in **child-before-parent** order; optional `DROP EXTENSION ltree` only if no other objects depend on it — comment the safe default (often **omit** `DROP EXTENSION` in downgrade for local dev friendliness).

## Index and constraint checklist (ROADMAP / DATA-02)

Non-negotiable artifacts in migration:

1. `ix`/`INDEX` on **`branches(thread_id)`**
2. Index on **`branches(parent_branch_id)`**
3. Index on **`edges(parent_branch_id)`**
4. Index on **`merge_events(target_branch_id)`**
5. **`UNIQUE` constraint on `merge_events.idempotency_key`**

Exact PostgreSQL object names can vary; acceptance is **semantic coverage** + grep for column names in `CREATE INDEX` / `CREATE UNIQUE INDEX` statements.

## Testing posture (refined)

- **Markers:** `@pytest.mark.asyncio` for async tests; optional `@pytest.mark.integration` + `RUN_DB_INTEGRATION=1` for tests that require Docker Postgres (keeps default `uv run pytest` fast on laptops without DB).
- **Fixtures:** `async_engine` + `async_session` scoped **function**; use **`Base.metadata.create_all`** only in **isolated test SQLite** if ever needed — **project forbids SQLite as product DB**, but ephemeral SQLite is still discouraged if it cannot represent `LTREE`; **prefer real Postgres** for graph tests.
- **Rollback test pattern:** Within `async with session.begin():`, flush inserts, then `raise RuntimeError("inject")` — outer test catches and opens new session to count rows = 0.

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Async URL typo silent failure | Unit test: `async_database_url` string contains `psycopg_async` when sync URL uses `psycopg`. |
| ltree invalid path at runtime | Repository helpers build paths from validated integer labels or slugs; document allowed charset. |
| Alembic drift from models | CI or README one-liner: `uv run alembic check` after metadata changes (when supported) or manual diff discipline. |

## References

- SQLAlchemy asyncio: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html  
- psycopg 3 connection strings: https://www.psycopg.org/psycopg3/docs/api/connections.html  
- Alembic cookbook / op API: https://alembic.sqlalchemy.org/en/latest/ops.html  
- PostgreSQL ltree: https://www.postgresql.org/docs/current/ltree.html  

---

## Validation Architecture

**Nyquist-aligned validation for Phase 2**

| Dimension | Implementation |
|-----------|------------------|
| **Automated per task** | Each PLAN `<verify>` runs **`cd backend && uv run pytest …`** (or scoped file) — no manual-only gates for core DATA reqs. |
| **Wave 0** | Satisfied by existing Phase 1 pytest layout; Phase 2 adds async/session fixtures only if needed. |
| **Integration clarity** | Split **fast** metadata/unit tests from **Postgres+ltree** tests behind `RUN_DB_INTEGRATION=1` or pytest marker; document in `backend/README.md`. |
| **Regression budget** | `uv run pytest` after each plan wave; keep default run under ~60s where possible. |
| **Security** | Parameterized SQL only; never log `database_url`; threat models in PLAN cover STRIDE-lite for persistence layer. |

**Quick:** `cd backend && uv run pytest tests/test_health.py -q`  
**Full:** `cd backend && uv run pytest`  
**Schema smoke:** `cd backend && uv run alembic upgrade head`

**Sign-off:** All DATA-01..04 automated; `alembic upgrade head` clean on empty DB.

---

## RESEARCH COMPLETE

Refreshed research is aligned with **02-CONTEXT** (D-01..D-06), **DATA-01..DATA-04**, and current **`backend/app/main.py`** (sync engine to be replaced during execution, not duplicated long-term).
