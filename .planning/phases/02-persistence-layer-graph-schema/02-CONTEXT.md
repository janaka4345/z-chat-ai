# Phase 2: Persistence Layer (Graph Schema) - Context

**Gathered:** 2026-05-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 2 delivers the **normalized graph persistence layer** that later phases consume: SQLAlchemy 2.0 models and Alembic baseline for **`threads`**, **`branches`**, **`edges`**, **`merge_events`** with the indexes named in `.planning/ROADMAP.md`; cross-table mutations wrapped in **one transaction** where DATA-03 applies; **cursor keyset** branch listing with **`limit ≤ 100`**, documented and covered by tests (including cursor edge cases and rollback-on-failure for multi-table DAO operations).

**Explicitly out of scope for Phase 2:** HTTP APIs, auth middleware, streaming, merge queue worker, message/transcript rows, fork/stream locks — those belong to Phases 3–4. **`source_message_id` and any `messages` table** are **Phase 3** concerns; Phase 2 must not add a messages table solely to satisfy later fork keys.

</domain>

<decisions>
## Implementation Decisions

### Table scope vs later fork API
- **D-01:** Phase 2 implements **only** the four CEO-locked graph tables (`threads`, `branches`, `edges`, `merge_events`). **No** `messages` / transcript / `transcript_events` table in this phase; Phase 3 introduces message identity when the fork API lands.

### SQLAlchemy session and FastAPI
- **D-02:** Use **async SQLAlchemy** — `create_async_engine` + **`AsyncSession`** for database access from async FastAPI code paths. Integration tests should use the same async session style (or documented async test harness), not a divergent sync-only stack.

### Branch listing: pagination and order
- **D-03:** Branch listing uses **explicit keyset** parameters (e.g. `after_created_at` + `after_id` or equivalent documented pair) — **not** opaque cursor blobs for the DAO/public contract.
- **D-04:** **Canonical order is tree order** for branch listings. Persist ordering using **PostgreSQL `ltree`**: enable the **`ltree` extension** in the Alembic baseline migration; store an **`ltree` (or compatible) column** on `branches` (name left to implementer) suitable for tree-ordered scans and stable pagination. Document extension requirement in migration comments and bring-up docs (local Postgres / Docker).

### Primary keys
- **D-05:** **Hybrid primary keys:** **`threads.id` is UUID** (stable external/session identity for future APIs and logs). **`branches`**, **`edges`**, and **`merge_events`** use **bigint** surrogate primary keys and bigint/UUID foreign keys as appropriate (`branches.thread_id` → UUID, child/parent branch FKs → bigint, etc.).

### Package layout (DAO / persistence)
- **D-06:** Persistence code is organized to **mirror the future CEO service split** (`BranchService`, `MergeService`, etc.) — not a single anonymous `dao.py`. Use an explicit structure (e.g. under `backend/app/services/` or `backend/app/persistence/` with subpackages per aggregate / bounded context) so repositories remain **thin** and callable from services in Phase 3+. Exact submodule names are **implementer discretion** within this constraint.

### Claude's Discretion
- **D-07:** Exact **`ltree` column name**, path encoding convention (e.g. label choice), and index pairings for listing queries.
- **D-08:** Exact repository class names and file paths under the chosen `services/` or `persistence/` tree; Alembic file naming and autogenerate vs hand-written migration strategy **as long as** baseline matches DATA-02 index list and CEO table set.

### Folded Todos

_(None — `todo.match-phase` returned no matches.)_

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and requirements
- `.planning/ROADMAP.md` — Phase 2 goal, success criteria, index list, integration-test expectations.
- `.planning/REQUIREMENTS.md` — **DATA-01** through **DATA-04** (models, migration indexes, transactional DAO, cursor pagination).
- `.planning/PROJECT.md` — Constraints (Postgres-only, SQLAlchemy + Alembic, ownership pattern later).

### Locked product / engineering decisions
- `CEO-REVIEW.md` — Normalized graph tables; merge and streaming semantics at product level (inform merge_events shape, not Phase 2 HTTP).
- `ENG-REVIEW.md` — Golden-path / contract testing posture for later phases; align test style with project norms.

### Prior phase context
- `.planning/phases/01-foundation-build-plumbing/01-CONTEXT.md` — Postgres compose, fail-fast `DATABASE_URL`, optional `OPENAI_API_KEY`, README split.

### Codebase intelligence
- `.planning/codebase/STACK.md` — SQLAlchemy, Alembic, psycopg versions.
- `.planning/codebase/ARCHITECTURE.md` — Backend package layout expectations (`backend/app/`).
- `.planning/codebase/INTEGRATIONS.md` — Current state of DB integration (pre-models).

### Implementation anchors (live code)
- `backend/app/main.py` — FastAPI app entry; lifespan hooks are the natural place for engine/session factory wiring later.
- `backend/app/settings.py` — Pydantic settings; `DATABASE_URL` already validated for Phase 1.
- `docker-compose.yml` — Local Postgres service for integration tests.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`backend/app/settings.py`** — `DATABASE_URL` and env validation already centralised for engine construction.
- **`backend/app/main.py`** — FastAPI app + lifespan pattern for startup/shutdown (engine dispose, etc.).
- **Phase 1 pytest conventions** — DB ping skip under `PYTEST_CURRENT_TEST` documented in `01-01-SUMMARY.md`; persistence tests should follow the same “optional live Postgres” discipline unless the project later mandates Docker for CI.

### Established Patterns
- **Async FastAPI** — Prefer async endpoints and async DB I/O consistently (**D-02**).
- **Fail-fast configuration** — Settings module already rejects invalid/missing required env for core boot paths.

### Integration Points
- **Alembic** — New `alembic.ini` + `versions/` under `backend/` (or chosen layout) must align with `uv run alembic upgrade head` per ROADMAP success criterion 1.
- **pytest + httpx** — Already in backend dev dependencies from Phase 1; integration tests for round-trip and rollback belong beside existing tests.

</code_context>

<specifics>
## Specific Ideas

- Discussion (`/gsd-discuss-phase 2`, 2026-05-10) selected: **four tables only**; **AsyncSession**; **explicit keyset** cursors; **tree-ordered** listings via **`ltree`**; **UUID `threads.id`** with **bigint** PKs on other graph tables; **persistence package aligned with future Branch/Merge services**.

</specifics>

<deferred>
## Deferred Ideas

- **`messages` / `source_message_id` / transcript persistence** — deferred to **Phase 3** with fork API (**D-01**); do not expand Phase 2 scope to message rows.
- **Redis, pgAdmin, read replicas** — not part of Phase 2 persistence baseline.

### Reviewed Todos (not folded)

_(None.)_

</deferred>

---

*Phase: 2-Persistence Layer (Graph Schema)*
*Context gathered: 2026-05-10*
