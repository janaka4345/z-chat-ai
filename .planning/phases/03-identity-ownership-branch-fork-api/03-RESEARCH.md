# Phase 3: Identity, Ownership & Branch/Fork API — Research

**Researched:** 2026-05-30  
**Domain:** FastAPI HTTP API + stub dev identity + Postgres graph extensions (messages, fork_events, stream lock)  
**Confidence:** HIGH (stack/patterns verified against live repo + Context7 + Phase 2 artifacts); MEDIUM (ltree child-path algorithm is implementer discretion per D-07 carryover)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Resolve `current_user.id` as **`X-User-Id` header when present**, else **`DEV_USER_ID` from settings** (Pydantic-validated UUID).
- **D-02:** When **both header and env are absent**, fall back to a **documented built-in default dev UUID** (constant in settings module + `.env.example` / README); do not fail boot.
- **D-03:** Frontend sends the same identity: **`VITE_DEV_USER_ID`** → attach **`X-User-Id`** on every API `fetch` (shared client helper under `frontend/src/`).
- **D-04:** **Full authz sweep:** resources enforce `owner_id == current_user.id`; a valid UUID that does **not** own the resource → **`403 Forbidden`** + audit (not treated as alternate tenant in v1).
- **D-05:** Add a dedicated **`messages` table** in Phase 3 (Alembic migration): at minimum **`id` (UUID PK)**, **`branch_id` (FK)**, **`role`**, **`content`** (text, may be stub until Phase 4), **`created_at`**.
- **D-06:** **Forkable roles:** **assistant and system only** — fork targeting a **user** message → **`422`** (or **`403`** if framed as policy); aligns with CEO Q5 message-level fork without user-message forks.
- **D-07:** **`POST /threads`** creates thread + root branch with **empty transcript** (zero messages) until Phase 4 streaming persists turns.
- **D-08:** API and DB use **UUID** for **`source_message_id`** everywhere.
- **D-09:** Persist streaming state on **`branches.is_streaming`** (boolean, default false) plus **`stream_started_at`** (nullable timestamptz) for rich 409 payloads.
- **D-10:** Expose **public stub stream lifecycle routes** that Phase 4 will reuse (e.g. start/end on a branch) — set/clear `is_streaming` without emitting tokens in Phase 3.
- **D-11:** Fork (and future merge) while locked → **`409 Conflict`** with envelope **`code: "STREAM_LOCK_ACTIVE"`**, human **`message`**, and **`details`**: `{ "branch_id", "stream_started_at", "hint" }`.
- **D-12:** Lock scope: **`POST .../fork`** blocked while streaming; **merge operations** (Phase 4 endpoints) **must also check** `is_streaming` on the involved branch(es) and return the same 409 shape.
- **D-13:** New **`fork_events`** table with **`UNIQUE (owner_id, source_branch_id, source_message_id, client_request_id)`** and FK to created **child branch** / edge as appropriate.
- **D-14:** Duplicate request (same quadruple, same owner) → **`200 OK`** with **same child branch representation** and **`existing: true`** (idempotent replay, not 409).
- **D-15:** **`client_request_id` required** in fork request body; missing → **`422`**.
- **D-16:** Idempotency scope **includes `owner_id`** in the unique constraint so client keys cannot collide across owners post-OAuth.
- **D-17:** Phase 3 audit = **structured JSON log line only** (no `audit_logs` Postgres table yet; Phase 6 may add durable storage).
- **D-18:** Emit audit log on **every `403`** from thread/branch/fork (and related graph read/write) endpoints in this phase.
- **D-19:** Each authz audit line includes **`request_id`**, **`attempted_user_id`**, **`owner_id`**, **`resource_type`**, **`resource_id`**, **`route`**, **`outcome`**, **`timestamp`**.
- **D-20:** Log level **`WARNING`** for ownership violations.
- **D-21:** Uniform JSON error body for **`403`**, **`409`**, **`422`**: `{ "code": string, "message": string, "details": object | null }` — not full RFC7807 in Phase 3.
- **D-22:** Standard **`code`** values (document in OpenAPI): e.g. **`FORBIDDEN`**, **`STREAM_LOCK_ACTIVE`**, **`VALIDATION_ERROR`**, **`FORK_TARGET_NOT_FORKABLE`**; stream-lock and idempotency responses populate **`details`** as specified above.
- **D-23:** Implement via **FastAPI exception handlers** / shared **`HTTPException` factory** in `backend/app/` so all Phase 3 routes share one envelope.

### Claude's Discretion

- Exact **default dev UUID** constant, middleware vs dependency-injection pattern for `CurrentUser`, and **route path** naming (`/api/v1/...` prefix or not).
- **`messages.content`** nullability vs empty string; minimal seed helpers for tests only.
- **`fork_events`** column names beyond the unique quadruple; whether **`existing`** lives top-level or inside **`details`** (prefer top-level sibling to branch payload for clarity).
- Stub stream route names and request bodies as long as Phase 4 can adopt them without breaking clients.

### Deferred Ideas (OUT OF SCOPE)

- **`audit_logs` Postgres table** — deferred to Phase 6 observability; Phase 3 uses structured logs only (**D-17**).
- **RFC7807 Problem Details** — deferred; custom `{ code, message, details }` is sufficient for v1 (**D-21**).
- **Real SSE / OpenAI streaming** — Phase 4; stub routes only set lock flag in Phase 3.
- **Merge HTTP API** — Phase 4; must honor **D-12** streaming check when implemented.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| IDEN-01 | Stub identity middleware (header / env, no login UI) | `Depends(get_current_user)` + `Header(alias="X-User-Id")` + `Settings.dev_user_id` + default UUID constant (**D-01–D-02**) [CITED: fastapi.tiangolo.com] |
| IDEN-02 | Every branch/thread endpoint enforces `owner_id == current_user.id` | Shared `authorize_thread_owner` / `authorize_branch_owner` helpers loading `Thread.owner_id` via join; apply on all Phase 3 routes (**D-04**) |
| IDEN-03 | Unauthorized → `403` + structured body + audit log | `AppError(FORBIDDEN)` + `@app.exception_handler` JSON envelope + WARNING structured log (**D-17–D-23**) |
| IDEN-04 | Frontend same identity via env + header on fetch | Extend `frontend/src/env.ts` with `VITE_DEV_USER_ID`; shared `apiFetch` attaches `X-User-Id` (**D-03**) |
| BRAN-01 | `POST /threads` → thread + root branch, empty transcript | Wire `GraphRepository.create_thread_with_root_branch(owner_id=current_user.id)`; no message rows (**D-07**) |
| BRAN-02 | Fork from assistant message → child branch | `POST /branches/{id}/fork` + `messages` validation + `add_child_branch` + `fork_events` (**D-05–D-06, D-08**) |
| BRAN-03 | Fork while streaming → `409 STREAM_LOCK_ACTIVE` | Check `branches.is_streaming` before fork; stub start/end routes flip flag (**D-09–D-11**) |
| BRAN-04 | Child records `parent_branch_id` + source `message_id` | `Branch.parent_branch_id` (existing) + `fork_events.source_message_id` (and `child_branch_id`) for breadcrumb/merge wiring |
| BRAN-05 | Concurrent same idempotency triple → one child | `UNIQUE` on `fork_events` + transaction + `IntegrityError` replay path → `200` + `existing: true` (**D-13–D-16**) [CITED: sqlalchemy en/20 ORM] |
</phase_requirements>

## Summary

Phase 3 turns the Phase 2 **internal** `GraphRepository` into a **public, ownership-checked HTTP API** while adding the first **message** and **fork idempotency** tables CEO/ENG reviews demanded. The backend already runs **FastAPI 0.136.1** with **async SQLAlchemy**, **Alembic baseline `0001_baseline_graph`**, and **httpx-based ASGI tests** — Phase 3 extends that spine rather than replacing it.

The highest-risk implementation choices are **(1)** composing **multi-step fork mutations in one database transaction** despite `GraphRepository` methods that currently call `session.begin()` internally, **(2)** **concurrent fork idempotency** via Postgres `UNIQUE` + replay (not ad hoc SELECT-then-INSERT), and **(3)** a **blocking `[BLOCKING] alembic upgrade head`** before any handler tests touch `messages` / `fork_events`. Identity stays deliberately thin: **`X-User-Id` → `DEV_USER_ID` → built-in default UUID** with **no 401** in v1, but **403 + audit** when a valid non-owner UUID hits a resource.

**Primary recommendation:** Add `backend/app/api/`, `auth/`, `services/`, `schemas/`, and `errors/` packages; ship migration **`0002_messages_fork_stream`**; implement fork in a **single repository method** (or service-level transaction without nested `begin()` pitfalls); test with **httpx `ASGITransport`** + existing `db_session` fixture extended to truncate new tables.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Resolve dev user id (`X-User-Id`, env, default) | API / Backend | — | Server is source of truth for `current_user`; header is input, not trust boundary for ownership |
| Enforce `owner_id == current_user.id` | API / Backend | Database (FK integrity only) | CEO/ENG require per-request handler checks; DB does not know HTTP identity |
| HTTP routing, OpenAPI, error envelope | API / Backend | — | FastAPI routers + exception handlers |
| Thread/branch/fork/stream persistence | Database / Storage | API / Backend (orchestration) | Postgres + SQLAlchemy; API calls repository |
| Fork idempotency deduplication | Database / Storage | API / Backend | `UNIQUE` constraint is authoritative; API maps conflicts to `200 existing: true` |
| Stream lock (`is_streaming`) | Database / Storage | API / Backend | Durable flag Phase 4 reuses; stub routes set it in Phase 3 |
| Attach `X-User-Id` on API calls | Browser / Client | — | IDEN-04; no SSR secret leakage |
| Message transcript storage | Database / Storage | API / Backend | `messages` table; Phase 4 streaming writes rows later |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| FastAPI | 0.136.1 (lockfile) | HTTP API, DI, OpenAPI | Already in `backend/pyproject.toml` / `app/main.py` [VERIFIED: repo] |
| Pydantic Settings | ≥2.7.0 (declared) | `DEV_USER_ID`, secrets | Phase 1 pattern in `app/settings.py` [VERIFIED: repo] |
| SQLAlchemy | 2.0.49 (lockfile) | ORM + async sessions | Phase 2 models/repo [VERIFIED: repo] |
| Alembic | 1.18.4 (lockfile) | `0002_*` migration | Second revision after `0001_baseline_graph` [VERIFIED: repo] |
| psycopg async | 3.3.4 (lockfile) | Postgres driver | `Settings.async_database_url` [VERIFIED: repo] |
| httpx | ≥0.28.0 (dev group) | ASGI contract tests | `tests/test_health.py` pattern [VERIFIED: repo] |
| pytest + pytest-asyncio | ≥8.3 / ≥0.25 (dev) | Async API + DB tests | `conftest.py`, `asyncio_mode = auto` [VERIFIED: repo] |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Python `logging` + `json` | stdlib | Structured audit lines (**D-17–D-20**) | **Preferred for Phase 3** — zero new deps; emit one JSON object per WARNING |
| structlog | 25.5.0 on PyPI [slopcheck OK] | Ergonomic structured logs | Optional if planner wants cleaner context binding; add to `pyproject.toml` only if chosen |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `Depends(get_current_user)` | `@app.middleware("http")` | Middleware harder to test per-route; DI is FastAPI default [CITED: fastapi.tiangolo.com] |
| `IntegrityError` replay | `SELECT FOR UPDATE` + insert | Extra locking; UNIQUE + replay is simpler and matches ENG concurrent-fork gap |
| stdlib JSON logging | structlog | structlog nicer DX; not required for Phase 3 audit volume |

**Installation:** No mandatory new Python packages for core Phase 3. If structlog is chosen: `cd backend && uv add structlog`.

**Version verification:** FastAPI **0.136.1** confirmed via `uv run python -c "import fastapi; print(fastapi.__version__)"` in backend venv [VERIFIED: repo].

## Package Legitimacy Audit

| Package | Registry | slopcheck | Disposition |
|---------|----------|-----------|-------------|
| fastapi, sqlalchemy, alembic, psycopg, pydantic-settings | PyPI (project lockfile) | not re-run (already shipped) | Approved — existing deps |
| httpx, pytest, pytest-asyncio | PyPI (dev group) | [OK] | Approved — existing dev deps |
| structlog (optional) | PyPI | [OK] | Approved if planner adds logging helper |

**Packages removed due to slopcheck [SLOP] verdict:** none  
**Packages flagged as suspicious [SUS]:** none  

Phase 3 does **not** require new frontend npm packages for IDEN-04 (env + `fetch` headers only).

## Architecture Patterns

### System Architecture Diagram

```text
Client (fetch + X-User-Id)
        │
        ▼
┌───────────────────────────────────────┐
│  FastAPI app (main.py)                │
│  ├─ exception_handlers → {code,msg,details}
│  ├─ request_id middleware (ContextVar) │
│  └─ api/v1 routers                    │
│       ├─ POST /threads                │
│       ├─ GET  /threads/{id}/branches  │
│       ├─ POST /branches/{id}/fork     │
│       └─ POST /branches/{id}/stream/start|end (stub)
└───────────────┬───────────────────────┘
                │ Depends(get_current_user)
                │ Depends(get_db_session)
                ▼
┌───────────────────────────────────────┐
│  Services (authorize → mutate → DTO)  │
│  ThreadService / ForkService / Stream  │
└───────────────┬───────────────────────┘
                ▼
┌───────────────────────────────────────┐
│  GraphRepository (+ new fork method)  │
│  single transaction: fork_event +     │
│  child branch + edge                  │
└───────────────┬───────────────────────┘
                ▼
           PostgreSQL
    threads, branches, edges,
    messages, fork_events
```

### Recommended Project Structure

```text
backend/app/
├── main.py                 # mount routers, register handlers, request_id
├── settings.py             # dev_user_id, default_dev_user_id constant
├── auth/
│   ├── dependencies.py     # get_current_user, CurrentUser model
│   └── authorization.py    # thread/branch owner checks + audit helper
├── api/
│   ├── router.py           # APIRouter prefix /api/v1
│   ├── threads.py
│   ├── branches.py         # fork, list, stream stub
│   └── deps.py             # get_session from app.state.session_factory
├── schemas/
│   ├── errors.py           # ErrorBody, codes enum
│   ├── threads.py
│   ├── branches.py
│   └── messages.py
├── services/
│   ├── fork_service.py
│   └── stream_service.py
├── errors/
│   └── exceptions.py       # AppError + factory helpers
├── models/
│   ├── graph.py            # extend Branch, add Message, ForkEvent
│   └── ...
└── persistence/
    └── graph_repository.py # add fork_from_message, stream flags
alembic/versions/
    0002_messages_fork_stream.py
```

ROADMAP lists `POST /branches/{id}/fork` and thread creation; prefer **`GET /threads/{thread_id}/branches`** for list-with-cursor (wraps `list_branches_keyset`) — exact path is discretion.

### Pattern 1: Stub `CurrentUser` via FastAPI Depends

**What:** Resolve UUID from header, settings, then constant default.  
**When to use:** Every Phase 3 mutating/reading graph route.

```python
# Source: https://fastapi.tiangolo.com/tutorial/header-params/
from typing import Annotated
from uuid import UUID
from fastapi import Depends, Header
from app.settings import get_settings, DEFAULT_DEV_USER_ID

class CurrentUser:
    def __init__(self, id: UUID) -> None:
        self.id = id

async def get_current_user(
    x_user_id: Annotated[str | None, Header(alias="X-User-Id")] = None,
) -> CurrentUser:
    settings = get_settings()
    raw = x_user_id or settings.dev_user_id or str(DEFAULT_DEV_USER_ID)
    return CurrentUser(id=UUID(raw))
```

[CITED: fastapi.tiangolo.com — Header params + Depends pattern]

### Pattern 2: Uniform error envelope via exception handlers

**What:** Raise `AppError(status_code, code, message, details)`; handler returns JSON.  
**When to use:** All `403`, `409`, `422` business errors (**D-21–D-23**).

```python
# Source: https://fastapi.tiangolo.com/tutorial/handling-errors/
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message, "details": exc.details},
    )
```

Map `RequestValidationError` separately to `code: "VALIDATION_ERROR"` with field errors in `details` [CITED: fastapi.tiangolo.com].

### Pattern 3: Ownership check + audit on 403

**What:** Load thread by id (via branch or direct); compare `thread.owner_id` to `current_user.id`; on mismatch log WARNING JSON and raise `FORBIDDEN`.  
**When to use:** Before any read/write on thread-scoped resources (**D-04, D-18–D-20**).

```python
import logging, json
from datetime import datetime, timezone

audit_log = logging.getLogger("authz.audit")

def emit_authz_denied(*, request_id, attempted_user_id, owner_id, resource_type, resource_id, route):
    audit_log.warning(
        json.dumps({
            "request_id": request_id,
            "attempted_user_id": str(attempted_user_id),
            "owner_id": str(owner_id) if owner_id else None,
            "resource_type": resource_type,
            "resource_id": str(resource_id),
            "route": route,
            "outcome": "forbidden",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
    )
```

### Pattern 4: Fork idempotency with UNIQUE + replay

**What:** In one transaction: (1) try select existing `fork_events` row by quadruple; (2) if missing, validate message + stream lock, insert child branch/edge, insert `fork_events`; (3) on `IntegrityError`, re-select and return same payload with `existing: true`.  
**When to use:** BRAN-05 concurrent fork tests.

```python
# Source: https://docs.sqlalchemy.org/en/20/orm/session_transaction.html
from sqlalchemy import exc

async with session.begin():
    existing = await session.execute(select(ForkEvent).where(...))
    row = existing.scalar_one_or_none()
    if row:
        return replay(row, existing=True)
    try:
        child = await create_child(...)
        session.add(ForkEvent(..., child_branch_id=child.id))
    except exc.IntegrityError:
        await session.rollback()  # or use begin_nested per SQLAlchemy docs
        row = await fetch_fork_event(...)
        return replay(row, existing=True)
```

**Planner note:** Prefer a **dedicated `GraphRepository.fork_from_message(...)`** that owns **one** `session.begin()` instead of chaining `add_child_branch()` (which currently opens its own `begin()` per call) [VERIFIED: `graph_repository.py`].

### Pattern 5: API tests with httpx ASGITransport

**What:** Mirror `tests/test_health.py` — async client against `app`, pass `headers={"X-User-Id": str(uuid)}`.  
**When to use:** All contract tests; combine with `db_session` fixture for Postgres integration.

```python
# Source: https://fastapi.tiangolo.com/advanced/async-tests/
from httpx import ASGITransport, AsyncClient
from app.main import app

@pytest.mark.asyncio
async def test_fork_forbidden(db_session):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.post(
            f"/api/v1/branches/{branch_id}/fork",
            json={"source_message_id": str(msg_id), "client_request_id": "req-1"},
            headers={"X-User-Id": str(other_user)},
        )
    assert r.status_code == 403
    assert r.json()["code"] == "FORBIDDEN"
```

[CITED: fastapi.tiangolo.com]

### Anti-Patterns to Avoid

- **Nested `session.begin()` without plan:** Calling `add_child_branch()` then separate `fork_events` insert in different begins breaks atomic idempotency — refactor or add composite repo method.
- **404 instead of 403 for wrong owner:** Leaks resource existence; CEO requires **403** + audit for cross-owner UUID (**D-04**).
- **409 on idempotent replay:** CEO/CONTEXT require **200** + `existing: true` (**D-14**), not conflict.
- **In-memory stream lock:** Must be durable on `branches` for multi-worker VPS later (**D-09**).
- **Skipping migration in CI/local:** Tests will fail mysteriously — gate with explicit **`alembic upgrade head`** task [BLOCKING].

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Dev identity / session tokens | Custom JWT in Phase 3 | Header + settings UUID (**D-01**) | OAuth deferred; keep swap mechanical |
| RFC7807 Problem Details | Full problem+json library | Fixed `{code,message,details}` (**D-21**) | Phase 5 UI needs stable shape |
| Idempotency store | Redis dedupe | `fork_events` UNIQUE + Postgres | Survives restarts; ENG concurrent-fork requirement |
| Cursor pagination | OFFSET/LIMIT | `list_branches_keyset` (Phase 2) | Already implements `(path, id)` tree order |
| OAuth-ready ownership | Client-trusted user id | Server `owner_id` column + handler check | IDEN-02 |

**Key insight:** Phase 3's product value is **correct contracts** (403, 409 stream lock, idempotent fork), not auth sophistication — invest in **repository transactions** and **parametrized contract tests**.

## Schema Design (migration `0002`)

Recommended DDL additions (planner translates to Alembic):

| Object | Columns / constraints | Notes |
|--------|----------------------|-------|
| `messages` | `id UUID PK`, `branch_id BIGINT FK → branches`, `role VARCHAR`, `content TEXT`, `created_at TIMESTAMPTZ` | Index `(branch_id, created_at)` for transcript reads |
| `branches` | `is_streaming BOOLEAN DEFAULT false`, `stream_started_at TIMESTAMPTZ NULL` | **D-09** |
| `fork_events` | `id`, `owner_id UUID`, `source_branch_id`, `source_message_id UUID`, `client_request_id VARCHAR`, `child_branch_id BIGINT FK`, `created_at`; **UNIQUE(owner_id, source_branch_id, source_message_id, client_request_id)** | **D-13, D-16**; BRAN-04 source pointer |

**`Thread.owner_id`:** Keep nullable in DB for backward compatibility or set NOT NULL in `0002` with backfill — API must always pass `current_user.id` on create (**D-04**).

**Ltree child path:** Phase 2 uses `"root"` then `"root.child1"` [VERIFIED: `test_graph_dao.py`]. Fork service should append a new label (e.g. count existing children + 1 or use `child_branch.id` post-flush) — document chosen rule in OpenAPI/README [ASSUMED: label scheme is implementer discretion per Phase 2 D-07 carryover].

## Common Pitfalls

### Pitfall 1: Repository transaction boundaries

**What goes wrong:** Partial fork — child branch exists without `fork_events` row (or duplicate children on concurrent requests).  
**Why it happens:** `GraphRepository.add_child_branch` opens `async with session.begin()` internally.  
**How to avoid:** Single `fork_from_message` repository method with one transaction; or refactor repository to optional `*, _managed: bool` / split read vs write helpers.  
**Warning signs:** BRAN-05 concurrency test flakes or leaves orphan branches.

### Pitfall 2: conftest TRUNCATE omits new tables

**What goes wrong:** Stale `fork_events` / `messages` pollute idempotency tests.  
**Why it happens:** `conftest.py` only truncates `edges, merge_events, branches, threads`.  
**How to avoid:** Extend TRUNCATE order: `fork_events, messages, edges, merge_events, branches, threads`.  
**Warning signs:** Idempotency test passes alone, fails in full suite.

### Pitfall 3: Stream lock TOCTOU

**What goes wrong:** Fork allowed mid-stream under race.  
**Why it happens:** Check `is_streaming` in Python without row lock.  
**How to avoid:** Re-check `is_streaming` inside the same transaction as fork insert; optional `SELECT ... FOR UPDATE` on parent branch row [CITED: postgresql.org/docs/current/explicit-locking.html].  
**Warning signs:** BRAN-03 test passes only when sequential.

### Pitfall 4: Wrong status for non-owner UUID

**What goes wrong:** Returning `404` or accepting any UUID.  
**How to avoid:** Always compare `thread.owner_id`; raise `403` + audit (**D-04, D-18**).

### Pitfall 5: Forgetting `[BLOCKING] alembic upgrade head`

**What goes wrong:** Handlers/query new columns against DB without migration.  
**How to avoid:** First plan task runs `cd backend && uv run alembic upgrade head`; CI documents same.

## Code Examples

### Settings extension (IDEN-01)

```python
from uuid import UUID
from pydantic import Field
from pydantic_settings import BaseSettings

DEFAULT_DEV_USER_ID = UUID("00000000-0000-4000-8000-000000000001")  # discretion: document in .env.example

class Settings(BaseSettings):
    dev_user_id: UUID | None = Field(default=None, validation_alias="DEV_USER_ID")
    # ... existing database_url, app_secret
```

Mirror in `frontend/src/env.ts`: `VITE_DEV_USER_ID: z.string().uuid().optional()` [VERIFIED: env.ts pattern].

### Stream lock 409 payload (BRAN-03)

```python
raise AppError(
    status_code=409,
    code="STREAM_LOCK_ACTIVE",
    message="Cannot fork while a response is streaming on this branch.",
    details={
        "branch_id": branch_id,
        "stream_started_at": branch.stream_started_at.isoformat() if branch.stream_started_at else None,
        "hint": "Wait until the assistant response completes, then retry.",
    },
)
```

### Fork success vs replay (BRAN-05)

```python
# 201 or 200 per API style; CONTEXT requires 200 on replay with existing: true
return ForkResponse(branch=child_dto, existing=False)
# replay:
return ForkResponse(branch=child_dto, existing=True)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `backend/main.py` print stub | `backend/app/main.py` FastAPI + lifespan | Phase 1 | Mount Phase 3 routers on `app` |
| Sync SQLAlchemy engine in lifespan | Async engine + session factory | Phase 2 | All handlers use `AsyncSession` |
| No HTTP graph API | Public `/api/v1/*` graph routes | Phase 3 (this) | Phase 5 UI depends on stable contract |
| No messages table | Normalized `messages` + fork_events | Phase 3 (this) | Enables message-level fork Q5 |

**Deprecated/outdated:**
- Extending `edges` alone for fork idempotency — rejected in discuss-phase (weaker semantics than `fork_events` table).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Child ltree path = `{parent.path}.{n}` with numeric/sequential label | Schema / fork service | Broken tree ordering in list API if inconsistent |
| A2 | `POST /threads` returns `201` with thread + root branch DTO | API design | UI/clients may expect 200 — align in OpenAPI |
| A3 | `GET /threads/{thread_id}/branches` is the list endpoint | API design | ROADMAP implies list; exact path is discretion |
| A4 | `owner_id` on `threads` backfilled to default UUID for pre-existing rows if NOT NULL added | Migration | Migration fails on non-null without backfill |
| A5 | stdlib JSON logging sufficient for D-17 audit | Standard Stack | Team may prefer structlog — either satisfies contract |

## Open Questions

1. **API prefix and status codes for create-thread**
   - What we know: ROADMAP says `POST /threads`; REST convention is `201`.
   - What's unclear: Whether Phase 5 client expects wrapped `{ data: ... }` envelope.
   - Recommendation: Use `/api/v1` prefix + plain JSON DTOs; document in OpenAPI; no extra wrapper unless frontend plan says otherwise.

2. **403 vs 422 for forkable role violation (D-06)**
   - What we know: Discussion selected assistant+system only; CONTEXT allows 422 or 403.
   - Recommendation: **`422` + `FORK_TARGET_NOT_FORKABLE`** for wrong role (validation); reserve **`403`** for ownership only — keeps audit sweep semantically clean.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Python | backend | ✓ | 3.13.7 | — |
| uv | backend deps | ✓ | 0.8.17 | pip manual |
| Docker | Postgres compose | ✓ | 29.2.1 | Local Postgres install |
| PostgreSQL | migrations + integration tests | ✓ (when compose up) | 18 (compose image) | Tests skip via `pytest.skip` in `db_session` |
| pg_isready CLI | optional probe | ✗ | — | Use `db_session` connect attempt (existing pattern) |

**Missing dependencies with no fallback:**
- Running Postgres for full BRAN-05 concurrency + authz sweep tests (compose or local instance).

**Missing dependencies with fallback:**
- None for core implementation (all stack deps already in `pyproject.toml`).

**Step 2.6 note:** Probed on Windows workspace 2026-05-30; integration tests use same skip pattern as Phase 2 when DB unreachable.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | pytest ≥8.3 + pytest-asyncio ≥0.25 + httpx ≥0.28 |
| Config file | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| Quick run command | `cd backend && uv run pytest tests/test_health.py tests/test_api_authz.py -q` |
| Full suite command | `cd backend && uv run pytest` |
| Schema smoke | `cd backend && uv run alembic upgrade head` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| IDEN-01 | Resolve user from header/env/default | unit | `uv run pytest tests/test_identity.py::test_current_user_resolution -x` | ❌ Wave 0 |
| IDEN-02 | Owner enforced on all graph routes | contract | `uv run pytest tests/test_api_authz.py -x` | ❌ Wave 0 |
| IDEN-03 | 403 body + audit log fields | contract | `uv run pytest tests/test_api_authz.py::test_forbidden_emits_audit -x` | ❌ Wave 0 |
| IDEN-04 | (frontend) header attached | unit (vitest) | `cd frontend && pnpm test -- src/lib/api-client.test.ts` | ❌ Wave 0 |
| BRAN-01 | Create thread + root, zero messages | integration | `uv run pytest tests/test_api_threads.py::test_create_thread_empty -x` | ❌ Wave 0 |
| BRAN-02 | Fork from assistant message | integration | `uv run pytest tests/test_api_fork.py::test_fork_assistant_message -x` | ❌ Wave 0 |
| BRAN-03 | Fork during stream → 409 | integration | `uv run pytest tests/test_api_fork.py::test_fork_stream_lock -x` | ❌ Wave 0 |
| BRAN-04 | parent_branch_id + source_message_id recorded | integration | `uv run pytest tests/test_api_fork.py::test_fork_records_lineage -x` | ❌ Wave 0 |
| BRAN-05 | Concurrent idempotent fork | integration | `uv run pytest tests/test_api_fork.py::test_concurrent_fork_idempotent -x` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `cd backend && uv run pytest tests/test_api_<area>.py -q` (scoped)
- **Per wave merge:** `cd backend && uv run pytest`
- **Phase gate:** Full suite green + `alembic upgrade head` on empty DB before `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `alembic/versions/0002_messages_fork_stream.py` — messages, fork_events, branch stream columns
- [ ] `[BLOCKING]` plan task: `cd backend && uv run alembic upgrade head`
- [ ] `tests/conftest.py` — TRUNCATE `fork_events`, `messages`
- [ ] `tests/test_identity.py` — header/env/default resolution
- [ ] `tests/test_api_authz.py` — parametrized owner vs non-owner sweep
- [ ] `tests/test_api_threads.py`, `tests/test_api_fork.py` — BRAN paths
- [ ] `frontend/src/lib/api-client.ts` + vitest — IDEN-04 header wiring
- [ ] `app/auth/`, `app/api/`, `app/errors/` packages — greenfield under `backend/app/`

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | yes (stub) | Dev UUID only; no password flow |
| V3 Session Management | no | No cookies/sessions in Phase 3 |
| V4 Access Control | yes | Server-side `owner_id == current_user.id` every request |
| V5 Input Validation | yes | Pydantic request models; role check for fork target |
| V6 Cryptography | no | No new crypto; `APP_SECRET` already required |
| V9 Logging | yes | Structured WARNING audit on 403 (**D-17–D-20**) |

### Known Threat Patterns for FastAPI + Postgres

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| IDOR on thread/branch UUID | Elevation of privilege | Handler ownership check + 403 audit (**D-04**) |
| Cross-tenant idempotency key reuse | Tampering | Include `owner_id` in UNIQUE (**D-16**) |
| SQL injection | Tampering | SQLAlchemy ORM / bound parameters only |
| Leaking resource existence via 404 | Information disclosure | Use **403** for wrong owner on graph routes |
| Concurrent duplicate forks | Tampering | DB UNIQUE + transactional replay (**BRAN-05**) |

## Project Constraints (from .cursor/rules/)

No `.cursor/rules/` directory found in repo [VERIFIED: glob]. Enforce instead from **CLAUDE.md / AGENTS.md**:

- FastAPI under `backend/app/` (not ad hoc `main.py` growth)
- Postgres only — no SQLite product path
- Per-request ownership even for single-user v1
- pytest + httpx for backend tests
- Never commit secrets; extend `.env.example` only

## Sources

### Primary (HIGH confidence)

- [VERIFIED: repo] `backend/app/models/graph.py`, `graph_repository.py`, `main.py`, `settings.py`, `tests/conftest.py`, `tests/test_health.py`, `alembic/versions/0001_baseline_graph.py`
- [CITED: fastapi.tiangolo.com] Depends + Header identity, exception handlers, httpx async tests
- [CITED: docs.sqlalchemy.org/en/20/orm] `session.begin()`, `IntegrityError` / nested transaction pattern
- `.planning/phases/03-identity-ownership-branch-fork-api/03-CONTEXT.md` — locked decisions D-01–D-23
- `CEO-REVIEW.md`, `ENG-REVIEW.md` — fork lock, ownership, concurrent fork idempotency

### Secondary (MEDIUM confidence)

- [CITED: postgresql.org/docs/current/explicit-locking.html] Row-level `FOR UPDATE` optional hardening for stream-lock races

### Tertiary (LOW confidence)

- None retained for planner-locked decisions; see Assumptions Log for discretion items.

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — pinned in repo lockfile and existing tests
- Architecture: **HIGH** — CONTEXT + ROADMAP + live repository patterns
- Pitfalls: **HIGH** — nested `begin()` verified in source; ENG review aligns on idempotency

**Research date:** 2026-05-30  
**Valid until:** ~2026-06-30 (stable FastAPI/SQLAlchemy); re-check Alembic if Phase 2 schema revisions land after this research

---

## RESEARCH COMPLETE
