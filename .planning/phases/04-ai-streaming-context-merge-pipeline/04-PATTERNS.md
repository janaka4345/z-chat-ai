# Phase 4: AI Streaming, Context & Merge Pipeline - Pattern Map

**Mapped:** 2026-06-01
**Files analyzed:** 18 new/modified files
**Analogs found:** 15 / 18

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `backend/app/api/branches.py` | route | streaming | `backend/app/api/branches.py` (fork/stream routes) | exact |
| `backend/app/api/admin.py` | route | request-response | `backend/app/main.py` (`/healthz`, `/api/v1/me`) | role-match |
| `backend/app/services/message_pipeline_service.py` | service | streaming | `backend/app/services/stream_service.py` + `fork_service.py` | role-match |
| `backend/app/services/context_service.py` | service | transform | `backend/app/persistence/graph_repository.py` (message/branch reads) | partial |
| `backend/app/services/merge_service.py` | service | event-driven | `backend/app/services/fork_service.py` | exact |
| `backend/app/services/merge_worker.py` | service | batch/event-driven | — | no analog |
| `backend/app/persistence/graph_repository.py` | repository | CRUD | `backend/app/persistence/graph_repository.py` (`fork_from_message`) | exact |
| `backend/app/schemas/branches.py` | schema | transform | `backend/app/schemas/branches.py` (`ForkRequest`/`ForkResponse`) | exact |
| `backend/app/settings.py` | config | — | `backend/app/settings.py` | exact |
| `backend/app/models/graph.py` | model | CRUD | `backend/app/models/graph.py` (`MergeEvent`, `ForkEvent`) | exact |
| `backend/alembic/versions/0003_*.py` | migration | — | `backend/alembic/versions/0002_messages_fork_stream.py` | exact |
| `backend/app/api/router.py` | config | — | `backend/app/api/router.py` | exact |
| `backend/app/main.py` | config | event-driven | `backend/app/main.py` (`lifespan`) | role-match |
| `backend/app/errors/exceptions.py` | utility | — | `backend/app/errors/exceptions.py` (`stream_lock_active`) | exact |
| `backend/tests/test_api_stream_pipeline.py` | test | streaming | `backend/tests/test_api_fork.py` | exact |
| `backend/tests/test_context_service.py` | test | transform | `backend/tests/test_graph_dao.py` | role-match |
| `backend/tests/test_merge_pipeline.py` | test | event-driven | `backend/tests/test_api_fork.py` (`test_concurrent_fork_idempotent`) | exact |
| `backend/tests/test_merge_worker.py` | test | batch | `backend/tests/test_graph_dao.py` | partial |
| `backend/tests/conftest.py` | test | — | `backend/tests/conftest.py` | exact |

## Pattern Assignments

### `backend/app/api/branches.py` (route, streaming) — MODIFY

**Analog:** existing `backend/app/api/branches.py` fork/stream routes

**Imports pattern** (lines 1-17):

```python
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from app.api.deps import DbSession
from app.auth.authorization import authorize_branch_owner, authorize_thread_owner
from app.auth.dependencies import CurrentUser, get_current_user
from app.errors.exceptions import validation_error
from app.request_context import request_id_ctx
from app.persistence.graph_repository import GraphRepository
from app.schemas.branches import BranchResponse, ForkRequest, ForkResponse
from app.services.fork_service import ForkService
from app.services.stream_service import StreamService
```

**Auth + route string pattern** (lines 71-78):

```python
route = f"POST /api/v1/branches/{branch_id}/fork"
await authorize_branch_owner(
    session,
    branch_id,
    user,
    request_id=_request_id(),
    route=route,
)
```

**Service delegation pattern** (lines 79-88):

```python
fork_service = ForkService()
result = await fork_service.fork(
    session,
    owner_id=user.id,
    source_branch_id=branch_id,
    source_message_id=body.source_message_id,
    client_request_id=body.client_request_id,
)
response.status_code = 200 if result.existing else 201
return result
```

**New route shape:** Add `POST /branches/{branch_id}/messages` returning `StreamingResponse(..., media_type="text/event-stream")`. Keep existing `stream/start|end` routes unchanged (D-02). Delegate orchestration to `MessagePipelineService`; do not embed LLM or lock logic in the route handler.

**SSE framing (no codebase analog — use RESEARCH.md Pattern 1):**

```python
from fastapi.responses import StreamingResponse

async def sse_events():
    async for event in pipeline.stream(...):
        yield f"data: {event.model_dump_json()}\n\n"

return StreamingResponse(sse_events(), media_type="text/event-stream")
```

---

### `backend/app/api/admin.py` (route, request-response) — NEW

**Analog:** `backend/app/main.py` dev/admin read endpoints

**Minimal read-only route pattern** (lines 108-118):

```python
@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/me")
async def dev_current_user(
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict[str, str]:
    return {"user_id": str(user.id)}
```

**Router registration pattern** from `backend/app/api/router.py` (lines 1-10):

```python
from fastapi import APIRouter

from app.api.branches import router as branches_router
from app.api.threads import router as threads_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(threads_router)
api_router.include_router(branches_router)
```

Add `admin_router` with prefix `/admin` or tag `admin`; expose DLQ/pending-merge list as typed Pydantic response (D-16). No authz beyond existing `get_current_user` for v1 dev mode.

---

### `backend/app/services/message_pipeline_service.py` (service, streaming) — NEW

**Analog:** `backend/app/services/stream_service.py` + `backend/app/services/fork_service.py`

**Constructor + repository injection** (stream_service lines 10-12, fork_service lines 11-13):

```python
class StreamService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()
```

**Transaction-wrapped lock lifecycle** (stream_service lines 14-30):

```python
async def start_stream(self, session: AsyncSession, branch_id: int) -> Branch:
    async with _managed_transaction(session):
        branch = await session.get(Branch, branch_id)
        if branch is None:
            raise ValueError("branch not found")
        branch.is_streaming = True
        branch.stream_started_at = datetime.now(timezone.utc)
        return branch

async def end_stream(self, session: AsyncSession, branch_id: int) -> Branch:
    async with _managed_transaction(session):
        branch = await session.get(Branch, branch_id)
        ...
        branch.is_streaming = False
        branch.stream_started_at = None
        return branch
```

**Orchestration contract:** Single public method (e.g. `stream_message`) must enforce ordering: acquire lock → persist user message → assemble context → stream LLM tokens → persist final/partial assistant → release lock → yield done SSE (CTX-06). Wrap `StreamService.start_stream`/`end_stream`; never release lock in `finally` before persistence commit.

**Thin service delegation** (fork_service lines 15-34):

```python
async def fork(...) -> ForkResponse:
    child, existing = await self._repository.fork_from_message(...)
    return ForkResponse(
        branch=BranchResponse.model_validate(child),
        existing=existing,
    )
```

---

### `backend/app/services/context_service.py` (service, transform) — NEW

**Analog:** `backend/app/persistence/graph_repository.py` (branch/message query patterns)

**Ordered branch listing** (graph_repository lines 103-107):

```python
stmt = (
    select(Branch)
    .where(Branch.thread_id == thread_id)
    .order_by(Branch.path.asc(), Branch.id.asc())
    .limit(limit)
)
```

**Message index for branch reads** (graph.py lines 84-86):

```python
__table_args__ = (
    Index("ix_messages_branch_id_created_at", "branch_id", "created_at"),
)
```

**Context assembly pattern:** Walk ancestry via `parent_branch_id` chain (path-only, D-05); load messages per branch ordered by `created_at`. Apply token threshold from settings (CTX-03); summarize oldest prefix only (D-07). On summarizer failure, fallback to last-N raw turns and return warning envelope with `kind="summarizer_fallback"` (D-08). No existing summarizer code — inject LLM via deepagents/langchain-openai per RESEARCH.md.

---

### `backend/app/services/merge_service.py` (service, event-driven) — NEW

**Analog:** `backend/app/services/fork_service.py` + `GraphRepository.record_merge_event`

**Service surface** (fork_service lines 11-34):

```python
class ForkService:
    def __init__(self, repository: GraphRepository | None = None) -> None:
        self._repository = repository or GraphRepository()

    async def fork(...) -> ForkResponse:
        child, existing = await self._repository.fork_from_message(...)
        return ForkResponse(branch=..., existing=existing)
```

**Merge enqueue baseline** (graph_repository lines 71-87):

```python
async def record_merge_event(
    self,
    session: AsyncSession,
    *,
    target_branch_id: int,
    source_branch_id: int | None,
    idempotency_key: str,
) -> MergeEvent:
    async with session.begin():
        merge_event = MergeEvent(...)
        session.add(merge_event)
        await session.flush()
        return merge_event
```

Extend with idempotent replay (D-11): return `(event, existing=True)` on duplicate key, mirroring fork's `existing` flag. Enqueue pending state; do not apply merge block inline — delegate apply to worker.

---

### `backend/app/services/merge_worker.py` (service, batch/event-driven) — NEW

**Analog:** None in codebase

**Reuse from repository:** `_managed_transaction`, `IntegrityError` retry path from `fork_from_message` (lines 155-246):

```python
try:
    async with _managed_transaction(session):
        existing_event = await self._select_fork_event(...)
        if existing_event is not None:
            ...
            return child, True
        ...
except IntegrityError:
    async with _managed_transaction(session):
        return await self._load_existing_fork(...)
```

**Canonical ordering** (requirement D-13 — no code yet):

```python
ordered = sorted(events, key=lambda e: (e.created_at, e.id))
```

Worker loop: poll pending merges → apply append-only block to parent transcript → mark success OR increment attempts with exponential backoff → move to DLQ at max attempts (MRG-02). Start via `lifespan` in `main.py` or documented CLI entrypoint.

---

### `backend/app/persistence/graph_repository.py` (repository, CRUD) — MODIFY

**Analog:** existing `fork_from_message` idempotency + transaction pattern

**Nested transaction helper** (lines 20-27):

```python
@asynccontextmanager
async def _managed_transaction(session: AsyncSession) -> AsyncIterator[None]:
    if session.in_transaction():
        async with session.begin_nested():
            yield
    else:
        async with session.begin():
            yield
```

**Idempotent insert with conflict recovery** (lines 155-246):

```python
try:
    async with _managed_transaction(session):
        existing_event = await self._select_fork_event(...)
        if existing_event is not None:
            return child, True
        ...
except IntegrityError:
    async with _managed_transaction(session):
        return await self._load_existing_fork(...)
```

**Add methods for:** load ancestry messages, enqueue merge with queue status columns, fetch pending/retryable merges, apply merge block append to parent `Message` rows, list DLQ entries. Use `begin_nested()` for optimistic enqueue races (MRG-03, MRG-05).

---

### `backend/app/schemas/branches.py` (schema, transform) — MODIFY

**Analog:** existing `ForkRequest` / `ForkResponse`

**Request validation** (lines 21-23):

```python
class ForkRequest(BaseModel):
    source_message_id: uuid.UUID
    client_request_id: str = Field(min_length=1)
```

**Response with idempotency flag** (lines 26-28):

```python
class ForkResponse(BaseModel):
    branch: BranchResponse
    existing: bool
```

**Add schemas:** `MessageStreamRequest` (user content), `SseTokenEvent`, `SseDoneEvent` (with optional `warning` object), `MergeRequest`, `MergeResponse` (with `existing: bool`), `MergeBlockMetadata` (D-10 fields). Use `ConfigDict(from_attributes=True)` on read models like `BranchResponse` (lines 9-18).

---

### `backend/app/settings.py` (config) — MODIFY

**Analog:** `backend/app/settings.py`

**Settings class pattern** (lines 11-29):

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    openai_api_key: str | None = Field(
        default=None, description="Optional until chat features land"
    )
```

**Cached accessor** (lines 54-56):

```python
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
```

Add CTX-03 knobs: `context_token_threshold`, `context_recent_turns`, `summarizer_fallback_turns`, merge worker `merge_max_attempts`, `merge_retry_base_seconds`. Follow existing `Field(..., description=...)` style.

---

### `backend/app/models/graph.py` (model) — MODIFY

**Analog:** `MergeEvent` + `ForkEvent` constraint patterns

**MergeEvent idempotency** (lines 165-188):

```python
class MergeEvent(Base):
    __tablename__ = "merge_events"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_merge_events_idempotency_key"),
    )
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    target_branch_id: Mapped[int] = mapped_column(...)
    source_branch_id: Mapped[int | None] = mapped_column(...)
    idempotency_key: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(...)
```

**ForkEvent composite unique key reference** (lines 108-118):

```python
__table_args__ = (
    UniqueConstraint(
        "owner_id",
        "source_branch_id",
        "source_message_id",
        "client_request_id",
        name="uq_fork_events_idempotency",
    ),
)
```

Extend `MergeEvent` with queue state: `status`, `attempt_count`, `next_retry_at`, `last_error`, `dlq_at` (or companion table if planner chooses). Add optional JSON/metadata column on `Message` for merge blocks and warning persistence (D-08, D-09).

---

### `backend/alembic/versions/0003_*.py` (migration) — NEW

**Analog:** `backend/alembic/versions/0002_messages_fork_stream.py`

**Revision header** (lines 1-13):

```python
"""Messages, fork_events, and branch stream-lock columns."""

revision: str = "0002_messages_fork_stream"
down_revision: Union[str, Sequence[str], None] = "0001_baseline_graph"
```

**Column add pattern** (lines 17-29):

```python
def upgrade() -> None:
    op.add_column(
        "branches",
        sa.Column(
            "is_streaming",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
```

**Table + constraint pattern** (lines 61-92):

```python
op.create_table(
    "fork_events",
    ...
    sa.UniqueConstraint(..., name="uq_fork_events_idempotency"),
)
```

Mirror for merge queue columns; set `down_revision = "0002_messages_fork_stream"`.

---

### `backend/app/api/router.py` (config) — MODIFY

**Analog:** self

```python
api_router = APIRouter(prefix="/api/v1")
api_router.include_router(threads_router)
api_router.include_router(branches_router)
```

Add `api_router.include_router(admin_router)` when admin module lands.

---

### `backend/app/main.py` (config, event-driven) — MODIFY

**Analog:** existing `lifespan`

**Startup/shutdown** (lines 41-62):

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    async_engine = get_async_engine()
    app.state.async_engine = async_engine
    app.state.session_factory = get_session_factory()
    ...
    try:
        yield
    finally:
        await dispose_async_engine()
```

Optional: spawn `MergeQueueWorker` asyncio task on startup, cancel on shutdown. Preserve `verify_langchain_openai_import()` smoke (lines 29-33, 54).

**Error envelope handler** (lines 82-91):

```python
@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "details": exc.details,
        },
    )
```

---

### `backend/app/errors/exceptions.py` (utility) — MODIFY

**Analog:** `stream_lock_active`

**AppError factory** (lines 39-54):

```python
def stream_lock_active(branch: Any = None) -> AppError:
    details: dict[str, Any] = {
        "hint": "Wait for the stream to complete before forking",
    }
    if branch is not None:
        details["branch_id"] = getattr(branch, "id", branch)
        ...
    return AppError(
        status_code=409,
        code="STREAM_LOCK_ACTIVE",
        message="Cannot fork while stream is active",
        details=details,
    )
```

Add factories for merge-in-progress, summarizer failures (if surfaced as HTTP errors), queue/DLQ not found — follow same `status_code` + `code` + `details` shape.

---

### `backend/tests/test_api_stream_pipeline.py` (test, streaming) — NEW

**Analog:** `backend/tests/test_api_fork.py`

**Header helper** (lines 15-16):

```python
def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}
```

**Integration test structure** (lines 19-37):

```python
@pytest.mark.asyncio
async def test_fork_assistant_message(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branch, message = await seed_thread_with_message(db_session)

    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={...},
    )
    assert response.status_code == 201
```

**Stream lock contract test** (lines 71-96):

```python
async def test_fork_stream_lock(...):
    start_response = await api_client.post(
        f"/api/v1/branches/{branch.id}/stream/start",
        headers=_owner_headers(),
    )
    assert start_response.status_code == 200
    fork_response = await api_client.post(...)
    assert fork_response.status_code == 409
    assert body["code"] == "STREAM_LOCK_ACTIVE"
```

For SSE: use `httpx` streaming (`async with client.stream("POST", ...)`) and parse `data: {...}\n\n` lines. Mock LLM/deepagents at service boundary to avoid network.

---

### `backend/tests/test_context_service.py` (test, transform) — NEW

**Analog:** `backend/tests/test_graph_dao.py`

**Repository unit test** (lines 8-36):

```python
@pytest.mark.asyncio
async def test_round_trip_thread_branches_merge(db_session) -> None:
    repo = GraphRepository()
    thread, root_branch = await repo.create_thread_with_root_branch(db_session)
    ...
    assert merge_event_count == 1
```

Test context assembly with seeded multi-branch ancestry; assert threshold triggers summarization path; assert fallback warning metadata.

---

### `backend/tests/test_merge_pipeline.py` (test, event-driven) — NEW

**Analog:** `backend/tests/test_api_fork.py` idempotency test

**Concurrent idempotency** (lines 99-140):

```python
async def test_concurrent_fork_idempotent(...):
    status_codes = await asyncio.gather(post_fork(), post_fork())
    assert sorted(status_codes) == [200, 201]

    replay_response = await api_client.post(...)
    assert replay_response.status_code == 200
    assert replay_body["existing"] is True
    assert len(fork_events) == 1
```

Mirror for merge `idempotency_key`. Add `test_out_of_order_canonical_order` injecting skewed `created_at` (MRG-05).

---

### `backend/tests/test_merge_worker.py` (test, batch) — NEW

**Analog:** `backend/tests/test_graph_dao.py` + transaction rollback test

**Rollback isolation** (lines 39-57):

```python
async def test_transaction_rollback_on_failure(db_session) -> None:
    with pytest.raises(RuntimeError, match="forced failure"):
        async with db_session.begin():
            ...
            raise RuntimeError("forced failure")
    thread_count = await db_session.scalar(...)
    assert thread_count == 0
```

Test retry→DLQ transitions with mocked clock or injected `next_retry_at`. No worker implementation exists yet — use RESEARCH.md backoff formula in test fixtures.

---

### `backend/tests/conftest.py` (test) — MODIFY

**Analog:** self

**DB session + truncate** (lines 39-67):

```python
@pytest.fixture
async def db_session() -> AsyncSession:
    ...
    command.upgrade(_alembic_config(), "head")
    async with session_factory() as session:
        async with session.begin():
            await session.execute(
                text(
                    "TRUNCATE TABLE fork_events, messages, edges, merge_events, "
                    "branches, threads RESTART IDENTITY CASCADE"
                )
            )
        yield session
```

**Seed helper** (lines 91-112):

```python
async def seed_thread_with_message(
    db_session: AsyncSession,
    *,
    owner_id: uuid.UUID = OWNER_USER_ID,
    role: Literal["assistant", "user", "system"] = "assistant",
) -> tuple[Thread, Branch, Message]:
```

Add: `FakeLlmStream` fixture, `consume_sse(response)` helper, multi-branch seed for ancestry tests. Extend truncate if new tables added in 0003 migration.

---

## Shared Patterns

### Authentication / Authorization

**Source:** `backend/app/api/branches.py` + `backend/app/auth/authorization.py`

**Apply to:** All new branch/message/merge/admin routes

```python
route = f"POST /api/v1/branches/{branch_id}/messages"
await authorize_branch_owner(
    session,
    branch_id,
    user,
    request_id=_request_id(),
    route=route,
)
```

Owner check joins `Branch` → `Thread` and compares `thread.owner_id` to `user.id` (authorization.py lines 66-92). Never build context from branches the caller does not own.

### Database Session + Auto-Commit

**Source:** `backend/app/api/deps.py`

**Apply to:** All route handlers using `DbSession`

```python
async def get_db_session(request: Request) -> AsyncIterator[AsyncSession]:
    factory = request.app.state.session_factory
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
```

Streaming routes: pipeline service must commit persistence before route generator completes; avoid holding uncommitted state across SSE yield boundary.

### Transaction Boundaries

**Source:** `backend/app/persistence/graph_repository.py`

**Apply to:** All repository mutations, merge enqueue, lock toggles

```python
async with _managed_transaction(session):
    ...
```

Use `begin_nested()` when already inside a transaction (savepoint for idempotent races).

### Error Envelope

**Source:** `backend/app/main.py` + `backend/app/errors/exceptions.py`

**Apply to:** HTTP errors; SSE terminal events use parallel JSON shape for warnings

```python
return JSONResponse(
    status_code=exc.status_code,
    content={
        "code": exc.code,
        "message": exc.message,
        "details": exc.details,
    },
)
```

### Idempotent Mutation Response

**Source:** `backend/app/services/fork_service.py` + `backend/tests/test_api_fork.py`

**Apply to:** Merge enqueue API and worker replay

```python
return ForkResponse(
    branch=BranchResponse.model_validate(child),
    existing=existing,
)
```

HTTP 201 on first write, 200 on replay; `existing: true` in body; exactly one DB row per idempotency key.

### Test Seeding + Auth Headers

**Source:** `backend/tests/conftest.py`

**Apply to:** All Phase 4 integration tests

```python
OWNER_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000010")

def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}
```

### LLM Import Smoke

**Source:** `backend/app/main.py`

**Apply to:** Agent service module initialization

```python
def verify_langchain_openai_import() -> None:
    import langchain_openai  # noqa: PLC0415
    assert langchain_openai is not None
```

Deepagents wiring has no in-repo analog yet — follow RESEARCH.md `create_deep_agent` example; keep provider string configurable via settings.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `backend/app/services/merge_worker.py` | service | batch/event-driven | No background worker or retry loop exists in codebase |
| `backend/app/services/context_service.py` | service | transform | No context assembly or summarization logic yet |
| SSE streaming in API layer | route | streaming | No `StreamingResponse` or `text/event-stream` usage in repo |

Planner should use RESEARCH.md architecture diagram and FastAPI SSE examples for these gaps; still apply shared auth, transaction, and test patterns above.

## Metadata

**Analog search scope:** `backend/app/**`, `backend/tests/**`, `backend/alembic/versions/**`
**Files scanned:** 34
**Pattern extraction date:** 2026-06-01
