# Phase 3: Identity, Ownership & Branch/Fork API - Pattern Map

**Mapped:** 2026-05-30
**Files analyzed:** 28 new/modified files (from CONTEXT + RESEARCH)
**Analogs found:** 26 / 28

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `backend/app/settings.py` | config | transform | `backend/app/settings.py` | exact |
| `backend/app/main.py` | route (app shell) | request-response | `backend/app/main.py` | exact |
| `backend/app/models/graph.py` | model | CRUD | `backend/app/models/graph.py` | exact |
| `backend/app/models/__init__.py` | config | transform | `backend/app/models/__init__.py` | exact |
| `backend/alembic/versions/0002_messages_fork_stream.py` | migration | batch | `backend/alembic/versions/0001_baseline_graph.py` | exact |
| `backend/app/persistence/graph_repository.py` | service/repository | CRUD + transform | `backend/app/persistence/graph_repository.py` | exact |
| `backend/app/auth/dependencies.py` | middleware/deps | request-response | `backend/app/main.py` (lifespan/DI surface) | partial |
| `backend/app/auth/authorization.py` | middleware | request-response | — (greenfield) | none |
| `backend/app/errors/exceptions.py` | utility | request-response | — (greenfield) | none |
| `backend/app/api/router.py` | route | request-response | `backend/app/main.py` (`/healthz`) | partial |
| `backend/app/api/deps.py` | middleware/deps | request-response | `backend/app/main.py` (`app.state.session_factory`) | role-match |
| `backend/app/api/threads.py` | controller | request-response | `backend/app/persistence/graph_repository.py` | role-match |
| `backend/app/api/branches.py` | controller | request-response + streaming stub | `backend/app/persistence/graph_repository.py` | role-match |
| `backend/app/schemas/errors.py` | utility | transform | `backend/app/settings.py` (Pydantic fields) | partial |
| `backend/app/schemas/threads.py` | utility | transform | `backend/app/settings.py` | partial |
| `backend/app/schemas/branches.py` | utility | transform | `backend/app/settings.py` | partial |
| `backend/app/schemas/messages.py` | utility | transform | `backend/app/settings.py` | partial |
| `backend/app/services/fork_service.py` | service | CRUD + event-driven (idempotency) | `backend/app/persistence/graph_repository.py` + `MergeEvent` | role-match |
| `backend/app/services/stream_service.py` | service | request-response (lock flag) | `backend/app/persistence/graph_repository.py` | role-match |
| `backend/tests/conftest.py` | test | batch | `backend/tests/conftest.py` | exact |
| `backend/tests/test_identity.py` | test | request-response | `backend/tests/test_health.py` | role-match |
| `backend/tests/test_api_authz.py` | test | request-response | `backend/tests/test_health.py` | role-match |
| `backend/tests/test_api_threads.py` | test | CRUD | `backend/tests/test_graph_dao.py` | role-match |
| `backend/tests/test_api_fork.py` | test | CRUD + event-driven | `backend/tests/test_graph_dao.py` | role-match |
| `frontend/src/env.ts` | config | transform | `frontend/src/env.ts` | exact |
| `frontend/src/lib/api-client.ts` | utility | request-response | `frontend/src/env.ts` | partial |
| `frontend/src/lib/api-client.test.ts` | test | request-response | `frontend/src/lib/query-client-shell.test.tsx` | role-match |
| `backend/.env.example` / `backend/README.md` | config | — | Phase 1 env docs (referenced in CONTEXT) | partial |

## Pattern Assignments

### `backend/app/settings.py` (config, transform)

**Analog:** `backend/app/settings.py`

**Imports / module header** (lines 1-6):

```python
from functools import lru_cache
from urllib.parse import urlsplit, urlunsplit

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
```

**Settings class + env file** (lines 8-21):

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    app_secret: str = Field(
        ..., min_length=16, description="Server secret for future crypto/session use"
    )
```

**Cached accessor** (lines 46-48):

```python
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
```

**Phase 3 extension:** Add `DEFAULT_DEV_USER_ID` module constant + `dev_user_id: UUID | None = Field(default=None, validation_alias="DEV_USER_ID")`. Mirror optional UUID in frontend `env.ts` (see below). Do not break required `database_url` / `app_secret` fail-fast behavior from Phase 1.

---

### `backend/app/main.py` (route app shell, request-response)

**Analog:** `backend/app/main.py`

**Imports + logging** (lines 1-18):

```python
from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.persistence.session import (
    dispose_async_engine,
    get_async_engine,
    get_session_factory,
)
from app.settings import get_settings

log = logging.getLogger(__name__)
```

**Lifespan: engine + session factory on `app.state`** (lines 33-54):

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    async_engine = get_async_engine()
    app.state.async_engine = async_engine
    app.state.session_factory = get_session_factory()
    # ... db ping, yield, dispose ...
```

**App + simple route** (lines 57-62):

```python
app = FastAPI(lifespan=lifespan)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
```

**Phase 3 extension:** `app.include_router(api_router, prefix="/api/v1")`; register `AppError` + `RequestValidationError` handlers; optional `request_id` middleware (ContextVar). Keep pytest db-ping skip (`PYTEST_CURRENT_TEST` check, lines 40-44).

---

### `backend/app/models/graph.py` (model, CRUD)

**Analog:** `backend/app/models/graph.py`

**Imports + Base** (lines 1-11):

```python
from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import UserDefinedType

from app.models.base import Base
```

**Thread with `owner_id`** (lines 21-36):

```python
class Thread(Base):
    __tablename__ = "threads"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=func.gen_random_uuid(),
    )
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
```

**Branch FK + ltree path** (lines 39-60):

```python
class Branch(Base):
    __tablename__ = "branches"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    thread_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("threads.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parent_branch_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("branches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    path: Mapped[str] = mapped_column(LtreePath(), nullable=False)
```

**Idempotency via `UniqueConstraint` (fork_events analog)** — `MergeEvent` (lines 85-108):

```python
class MergeEvent(Base):
    __tablename__ = "merge_events"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_merge_events_idempotency_key"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    target_branch_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("branches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
```

**Phase 3 additions:** `Message` model (`branch_id` FK, `role`, `content`, `created_at`); `ForkEvent` with `UniqueConstraint("owner_id", "source_branch_id", "source_message_id", "client_request_id", name="uq_fork_events_idempotency")`; extend `Branch` with `is_streaming: Mapped[bool]` default `False`, `stream_started_at: Mapped[datetime | None]`.

---

### `backend/alembic/versions/0002_messages_fork_stream.py` (migration, batch)

**Analog:** `backend/alembic/versions/0001_baseline_graph.py`

**Revision header** (lines 1-13):

```python
"""Baseline graph schema."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_baseline_graph"
down_revision: Union[str, Sequence[str], None] = None
```

**Table create with UUID PK + FK** (lines 27-42):

```python
    op.create_table(
        "threads",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )
```

**UniqueConstraint on idempotency** (merge_events, lines 88-111):

```python
    op.create_table(
        "merge_events",
        ...
        sa.UniqueConstraint("idempotency_key", name="uq_merge_events_idempotency_key"),
    )
```

**Phase 3:** Set `revision = "0002_messages_fork_stream"`, `down_revision = "0001_baseline_graph"`. Add `messages`, `fork_events`, alter `branches` for stream columns; index `(branch_id, created_at)` on messages. `alembic/env.py` already imports `Base.metadata` from `app.models` — register new models in `models/__init__.py` before autogenerate/manual DDL.

---

### `backend/app/persistence/graph_repository.py` (repository, CRUD)

**Analog:** `backend/app/persistence/graph_repository.py`

**Imports** (lines 1-9):

```python
from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import and_, bindparam, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.graph import Branch, Edge, LtreePath, MergeEvent, Thread
```

**Atomic create thread + root** (lines 15-31):

```python
    async def create_thread_with_root_branch(
        self,
        session: AsyncSession,
        *,
        owner_id: uuid.UUID | None = None,
    ) -> tuple[Thread, Branch]:
        async with session.begin():
            thread = Thread(owner_id=owner_id)
            session.add(thread)
            await session.flush()

            root_branch = Branch(
                thread_id=thread.id, parent_branch_id=None, path="root"
            )
            session.add(root_branch)
            await session.flush()
            return thread, root_branch
```

**Child branch + edge in one transaction** (lines 33-51):

```python
    async def add_child_branch(
        self,
        session: AsyncSession,
        *,
        thread_id: uuid.UUID,
        parent_branch_id: int,
        path: str,
    ) -> Branch:
        async with session.begin():
            child_branch = Branch(
                thread_id=thread_id, parent_branch_id=parent_branch_id, path=path
            )
            session.add(child_branch)
            await session.flush()

            session.add(
                Edge(parent_branch_id=parent_branch_id, child_branch_id=child_branch.id)
            )
            return child_branch
```

**Keyset list (for GET branches)** (lines 71-90):

```python
        stmt = (
            select(Branch)
            .where(Branch.thread_id == thread_id)
            .order_by(Branch.path.asc(), Branch.id.asc())
            .limit(limit)
        )
```

**Critical planner note:** Each method opens its own `session.begin()`. Phase 3 `fork_from_message` must use **one** outer transaction (new method) — do not chain `add_child_branch()` + separate `fork_events` insert without refactoring nested `begin()` (see RESEARCH Pitfall 1).

---

### `backend/app/auth/dependencies.py` (middleware/deps, request-response)

**Analog:** `backend/app/main.py` (DI/lifespan only — no `Depends` in repo yet)

**Pattern to copy:** FastAPI `Depends` + `Header` from RESEARCH; settings access mirrors:

```python
from app.settings import get_settings
```

**Reference implementation (RESEARCH Pattern 1 — no live analog):**

```python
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

Wire as `user: Annotated[CurrentUser, Depends(get_current_user)]` on every `/api/v1` route.

---

### `backend/app/auth/authorization.py` (middleware, request-response)

**Analog:** None in codebase — use RESEARCH Pattern 3 + logging style from `main.py`

**Structured audit (stdlib, from RESEARCH):**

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

Load `Thread.owner_id` via branch/thread join; on mismatch call `emit_authz_denied` then raise `AppError` with `FORBIDDEN` (403). Never return 404 for wrong owner (CONTEXT D-04).

---

### `backend/app/errors/exceptions.py` (utility, request-response)

**Analog:** None — register on `app` like RESEARCH Pattern 2

```python
from fastapi import Request
from fastapi.responses import JSONResponse

@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message, "details": exc.details},
    )
```

Factory helpers: `forbidden()`, `stream_lock_active(branch)`, `fork_target_not_forkable()`, `validation_error(details)`.

---

### `backend/app/api/deps.py` (middleware/deps, request-response)

**Analog:** `backend/app/main.py` lifespan state (lines 37-38)

```python
    app.state.session_factory = get_session_factory()
```

**Pattern:** Session per request from `request.app.state.session_factory`:

```python
async def get_db_session(request: Request) -> AsyncIterator[AsyncSession]:
    factory = request.app.state.session_factory
    async with factory() as session:
        yield session
```

Use `Annotated[AsyncSession, Depends(get_db_session)]` in routers; pass session into services/repository.

---

### `backend/app/api/router.py` + `threads.py` + `branches.py` (controller, request-response)

**Analog:** `backend/app/main.py` `/healthz` + `GraphRepository.create_thread_with_root_branch`

**Minimal route shape (from main.py lines 60-62):**

```python
@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
```

**Phase 3 becomes async router handlers:**

```python
from fastapi import APIRouter, Depends

router = APIRouter()

@router.post("/threads", status_code=201)
async def create_thread(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> ThreadResponse:
    repo = GraphRepository()
    thread, root = await repo.create_thread_with_root_branch(
        session, owner_id=user.id
    )
    ...
```

**Branches router:** `GET /threads/{thread_id}/branches` → `list_branches_keyset` after `authorize_thread_owner`; `POST /branches/{branch_id}/fork` → `ForkService`; stub `POST .../stream/start|end` → flip `is_streaming` / `stream_started_at`.

---

### `backend/app/schemas/*.py` (utility, transform)

**Analog:** `backend/app/settings.py` (Pydantic `Field` validation — no `BaseModel` in repo yet)

Use Pydantic v2 models with explicit UUID types, `client_request_id: str` required on fork body, response DTOs for thread/root branch and fork replay (`existing: bool` top-level per CONTEXT D-14).

---

### `backend/app/services/fork_service.py` (service, CRUD + idempotency)

**Analog:** `GraphRepository.add_child_branch` + `MergeEvent` uniqueness + `test_graph_dao.py` orchestration

**Repository call pattern from tests** (lines 9-24 of `test_graph_dao.py`):

```python
    repo = GraphRepository()

    thread, root_branch = await repo.create_thread_with_root_branch(db_session)
    child_branch = await repo.add_child_branch(
        db_session,
        thread_id=thread.id,
        parent_branch_id=root_branch.id,
        path="root.child1",
    )
```

**Idempotency:** Mirror `record_merge_event` insert + DB `UniqueConstraint`, but on `IntegrityError` re-select `fork_events` row and return `200` + `existing: true` (not 409). Validate message role in same transaction; check `branch.is_streaming` before insert (409 `STREAM_LOCK_ACTIVE`).

---

### `backend/app/services/stream_service.py` (service, request-response)

**Analog:** `GraphRepository` single-row update inside `async with session.begin()` (same transaction style as `create_thread_with_root_branch`)

Set `is_streaming=True`, `stream_started_at=now()` on start; clear on end. No SSE in Phase 3.

---

### `backend/tests/conftest.py` (test, batch)

**Analog:** `backend/tests/conftest.py` (exact)

**Env monkeypatch** (lines 16-22):

```python
@pytest.fixture(autouse=True)
def _test_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+psycopg://zchat:zchat_dev_password@127.0.0.1:5432/zchat?connect_timeout=3",
    )
    monkeypatch.setenv("APP_SECRET", "0123456789abcdef0123456789abcdef")
```

**Alembic upgrade + TRUNCATE** (lines 46-55):

```python
    command.upgrade(_alembic_config(), "head")

    async with session_factory() as session:
        async with session.begin():
            await session.execute(
                text(
                    "TRUNCATE TABLE edges, merge_events, branches, threads "
                    "RESTART IDENTITY CASCADE"
                )
            )
```

**Phase 3:** Extend TRUNCATE to `fork_events, messages` (before edges) per RESEARCH Pitfall 2.

---

### `backend/tests/test_health.py` (httpx contract tests)

**Analog:** `backend/tests/test_health.py` (exact)

```python
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_healthz_returns_ok() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/healthz")
    assert response.status_code == 200
```

**Phase 3 API tests:** Add `headers={"X-User-Id": str(uuid)}`, assert JSON `code` on 403/409/422, combine with `db_session` fixture for integration paths.

---

### `backend/tests/test_graph_dao.py` + `test_branch_cursor.py` (integration data setup)

**Analog:** `backend/tests/test_graph_dao.py`, `backend/tests/test_branch_cursor.py`

Use `db_session` + `GraphRepository` to seed threads/branches/messages for fork tests; keyset pagination test in `test_branch_cursor.py` validates list endpoint cursor contract.

---

### `frontend/src/env.ts` (config, transform)

**Analog:** `frontend/src/env.ts` (exact)

```typescript
import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const env = createEnv({
  server: {
    SERVER_URL: z.string().url().optional(),
  },
  clientPrefix: 'VITE_',
  client: {
    VITE_APP_TITLE: z.string().min(1).optional(),
  },
  runtimeEnv: import.meta.env,
  emptyStringAsUndefined: true,
})
```

**Phase 3:** Add `VITE_DEV_USER_ID: z.string().uuid().optional()` under `client`; consume in `api-client.ts` only via `env` export (no raw `import.meta.env`).

---

### `frontend/src/lib/api-client.ts` + `.test.ts` (utility + test)

**Analog:** `frontend/src/env.ts` + `frontend/src/lib/query-client-shell.test.tsx`

**Vitest import style** (query-client-shell.test.tsx lines 1-7):

```typescript
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Home } from '#/lib/home-shell.tsx'
```

**api-client pattern:**

```typescript
import { env } from '#/env.ts'

export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (env.VITE_DEV_USER_ID) {
    headers.set('X-User-Id', env.VITE_DEV_USER_ID)
  }
  return fetch(path, { ...init, headers })
}
```

Test: mock `fetch`, assert header present when env set.

---

## Shared Patterns

### Async session + transaction boundary

**Source:** `backend/app/persistence/graph_repository.py`  
**Apply to:** All repository mutations, especially `fork_from_message`

```python
async with session.begin():
    # all inserts/updates for one logical operation
```

Avoid nested `begin()` from calling multiple repository methods that each open their own transaction.

### Postgres idempotency constraint

**Source:** `backend/app/models/graph.py` (`MergeEvent`) + `0001_baseline_graph.py`  
**Apply to:** `ForkEvent` model + migration `0002`

```python
__table_args__ = (
    UniqueConstraint("idempotency_key", name="uq_merge_events_idempotency_key"),
)
```

Phase 3 uses composite UNIQUE on `(owner_id, source_branch_id, source_message_id, client_request_id)`.

### Settings fail-fast + cached getter

**Source:** `backend/app/settings.py`  
**Apply to:** `settings.py` extensions, `get_current_user` fallback chain

### FastAPI app lifecycle + pytest DB skip

**Source:** `backend/app/main.py`  
**Apply to:** `main.py` router mount, integration tests hitting DB

```python
if "PYTEST_CURRENT_TEST" not in os.environ:
    await _ping_database(async_engine)
```

### Integration test gate: alembic head + TRUNCATE

**Source:** `backend/tests/conftest.py`  
**Apply to:** All new API integration tests

### httpx ASGITransport contract tests

**Source:** `backend/tests/test_health.py`  
**Apply to:** `test_identity.py`, `test_api_authz.py`, `test_api_threads.py`, `test_api_fork.py`

### Frontend env validation (t3-env + Zod)

**Source:** `frontend/src/env.ts`  
**Apply to:** `VITE_DEV_USER_ID`, api-client header wiring

### Uniform API error JSON

**Source:** RESEARCH Pattern 2 (no live handler yet)  
**Apply to:** All Phase 3 routes — `{ "code", "message", "details" }`

### Authz audit on 403

**Source:** RESEARCH Pattern 3  
**Apply to:** `authorization.py` — WARNING JSON log, no Postgres `audit_logs` table in Phase 3

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `backend/app/auth/authorization.py` | middleware | request-response | No ownership-check or audit helpers in repo yet |
| `backend/app/errors/exceptions.py` | utility | request-response | No custom exception handlers or `AppError` type |
| `backend/app/api/router.py` | route | request-response | No `APIRouter` usage; only top-level `@app.get("/healthz")` |
| `backend/app/schemas/*.py` | utility | transform | No Pydantic response/request models in backend |
| `frontend/src/lib/api-client.ts` | utility | request-response | No shared `fetch` wrapper; greenfield |

**Planner fallback:** Use `03-RESEARCH.md` Patterns 1–5 and FastAPI official docs for greenfield files; still copy repo conventions (`from __future__ import annotations`, `app.*` imports, async handlers, pytest-asyncio).

---

## Metadata

**Analog search scope:** `backend/app/`, `backend/tests/`, `backend/alembic/`, `frontend/src/env.ts`, `frontend/src/lib/*.test.tsx`  
**Files scanned:** 20 tracked source/test files  
**Pattern extraction date:** 2026-05-30
