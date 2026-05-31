---
phase: 03-identity-ownership-branch-fork-api
reviewed: 2026-05-30T14:30:00Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - backend/alembic/versions/0002_messages_fork_stream.py
  - backend/app/auth/authorization.py
  - backend/app/auth/dependencies.py
  - backend/app/errors/exceptions.py
  - backend/app/main.py
  - backend/app/settings.py
  - backend/app/request_context.py
  - backend/app/models/graph.py
  - backend/app/persistence/graph_repository.py
  - backend/app/api/deps.py
  - backend/app/api/router.py
  - backend/app/api/threads.py
  - backend/app/api/branches.py
  - backend/app/schemas/errors.py
  - backend/app/schemas/threads.py
  - backend/app/schemas/branches.py
  - backend/app/schemas/messages.py
  - backend/app/services/fork_service.py
  - backend/app/services/stream_service.py
  - backend/tests/conftest.py
  - backend/tests/test_api_authz.py
  - backend/tests/test_api_fork.py
  - backend/tests/test_api_threads.py
  - backend/tests/test_identity.py
  - frontend/src/lib/api-client.ts
  - frontend/src/lib/api-client.test.ts
  - frontend/src/env.ts
findings:
  critical: 0
  warning: 5
  info: 2
  total: 7
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-05-30T14:30:00Z
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Phase 3 implements the planned identity chain (`X-User-Id` → `DEV_USER_ID` → default UUID), per-request ownership checks with WARNING JSON audit on owner mismatch, transactional fork idempotency under `SELECT … FOR UPDATE`, stream-lock 409 responses, and a uniform `{code, message, details}` envelope for `AppError` and Pydantic validation failures. Backend contract tests cover authz sweep (including `stream/end`), fork lineage, stream lock, concurrent idempotency, and role rejection.

**No blocker-severity defects** were found in ownership enforcement, SQL parameterization, fork idempotency (same quadruple), or in-transaction stream-lock re-check. The `FOR UPDATE` lock on the source branch serializes concurrent forks and prevents duplicate ltree sibling indices.

Five warnings remain: browser `apiFetch` cannot reach the backend without a proxy or client base URL; stream stub routes can leak raw 500s; fork idempotency recovery over-catches `IntegrityError`; `client_request_id` lacks schema max-length aligned with the DB column; and `fork_events.source_message_id` has no FK to `messages`.

## Critical Issues

None.

## Warnings

### WR-01: Browser `apiFetch` targets frontend origin, not backend API

**File:** `frontend/src/lib/api-client.ts:3-8`
**Issue:** In the browser, `resolveBaseUrl()` returns `window.location.origin` (Vite dev on port 3000). There is no Vite proxy in `frontend/vite.config.ts`, and `SERVER_URL` is server-only in `env.ts`. Client-side calls to `/api/v1/*` hit the frontend dev server, not FastAPI on `:8000`. IDEN-04 header wiring is correct, but end-to-end browser dev against the API will fail until base URL or proxy is configured.
**Fix:** Add a client-visible base URL (e.g. `VITE_API_BASE_URL` defaulting to `http://127.0.0.1:8000`) or configure a Vite dev proxy:

```typescript
// env.ts — add to client schema
VITE_API_BASE_URL: z.string().url().optional(),

// api-client.ts
function resolveBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return env.VITE_API_BASE_URL ?? window.location.origin
  }
  return env.SERVER_URL ?? 'http://127.0.0.1:8000'
}
```

### WR-02: Stream stub routes can return 500 for `ValueError`

**File:** `backend/app/services/stream_service.py:17-18,26-27`
**Issue:** `start_stream` / `end_stream` raise bare `ValueError("branch not found")` when `session.get` returns `None`. `branches.py` catches `ValueError` only on the list-branches handler, not on stream start/end. Although `authorize_branch_owner` runs first, any post-authz disappearance (or future refactor removing authz) surfaces as an unhandled 500 instead of the structured error envelope (D-21).
**Fix:** Replace with `AppError` or reuse `forbidden()`:

```python
from app.errors.exceptions import forbidden

if branch is None:
    raise forbidden()
```

Alternatively, wrap stream handlers with the same `except ValueError → validation_error` pattern used in `list_thread_branches`.

### WR-03: Broad `IntegrityError` catch in fork recovery

**File:** `backend/app/persistence/graph_repository.py:238-246`
**Issue:** The outer `except IntegrityError` treats every integrity failure as an idempotency replay. Unrelated violations (FK errors, future constraints) fall through to `_load_existing_fork`, then raise a misleading `422` `"Fork idempotency conflict without existing event"` instead of exposing the real DB failure.
**Fix:** Narrow the handler to the idempotency constraint name:

```python
except IntegrityError as exc:
    constraint = getattr(getattr(exc, "orig", None), "diag", None)
    constraint_name = getattr(constraint, "constraint_name", None)
    if constraint_name != "uq_fork_events_idempotency":
        raise
    async with _managed_transaction(session):
        return await self._load_existing_fork(...)
```

Or inspect `str(exc.orig)` for `uq_fork_events_idempotency` as a fallback.

### WR-04: `client_request_id` schema allows values longer than DB column

**File:** `backend/app/schemas/branches.py:23`
**Issue:** `ForkRequest.client_request_id` enforces `min_length=1` but no `max_length`. The DB column is `String(255)`. Oversized IDs pass Pydantic validation and fail at insert time—possibly tripping the broad `IntegrityError` handler (WR-03) with a confusing error instead of `VALIDATION_ERROR`.
**Fix:**

```python
client_request_id: str = Field(min_length=1, max_length=255)
```

### WR-05: `fork_events.source_message_id` has no FK to `messages`

**File:** `backend/app/models/graph.py:127-129`, `backend/alembic/versions/0002_messages_fork_stream.py:71`
**Issue:** `source_message_id` is stored as a bare UUID without a foreign key to `messages.id`. Application code validates message existence at fork time, but the database cannot enforce referential integrity. Orphaned or never-existent message IDs could be persisted in `fork_events` if validation is bypassed or relaxed later.
**Fix:** Add FK in a follow-up migration:

```python
source_message_id: Mapped[uuid.UUID] = mapped_column(
    UUID(as_uuid=True),
    ForeignKey("messages.id", ondelete="RESTRICT"),
    nullable=False,
)
```

Use `RESTRICT` (or `CASCADE` with explicit product decision) so fork lineage cannot outlive deleted messages silently.

## Info

### IN-01: `FORKABLE_ROLES` / `MessageRole` unused in fork validation

**File:** `backend/app/persistence/graph_repository.py:200-203`, `backend/app/schemas/messages.py:6-12`
**Issue:** Fork role checks duplicate string literals inline while `FORKABLE_ROLES` exists in schemas. Drift risk if roles expand later.
**Fix:** Import and use `FORKABLE_ROLES` (or compare against `MessageRole` values) in `fork_from_message`.

### IN-02: 403 on missing resources skips authz audit

**File:** `backend/app/auth/authorization.py:51-52,79-80`
**Issue:** When a thread or branch row is absent, `forbidden()` is raised without `emit_authz_denied`. This matches anti-enumeration posture (D-04) but differs from strict D-18 wording (“every 403”). Owner-mismatch 403s are audited correctly and covered by `test_forbidden_emits_audit`.
**Fix:** Document as intentional in README, or emit audit with `owner_id: null` if full D-18 compliance is desired.

---

_Reviewed: 2026-05-30T14:30:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
