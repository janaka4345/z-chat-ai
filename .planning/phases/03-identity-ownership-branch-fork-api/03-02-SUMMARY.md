---
phase: 03-identity-ownership-branch-fork-api
plan: "03-02"
subsystem: api
tags: [fastapi, sqlalchemy, authz, fork, stream-lock, pydantic]

requires:
  - phase: 03-01
    provides: messages/fork_events schema, dev identity, AppError envelope
provides:
  - authorize_thread_owner / authorize_branch_owner with WARNING JSON audit
  - GraphRepository.fork_from_message single-transaction fork + idempotency replay
  - /api/v1 threads, branches list, fork, stream start/end routes
affects:
  - 03-03 contract tests
  - Phase 4 streaming integration

tech-stack:
  added: []
  patterns:
    - "authorize_* before every graph route repository access"
    - "fork_from_message one session.begin with FOR UPDATE is_streaming re-check"
    - "Fork 201 on create, 200 + existing:true on idempotent replay"
    - "request_id_ctx in app/request_context.py to avoid main/api circular import"

key-files:
  created:
    - backend/app/auth/authorization.py
    - backend/app/schemas/errors.py
    - backend/app/schemas/threads.py
    - backend/app/schemas/branches.py
    - backend/app/schemas/messages.py
    - backend/app/services/fork_service.py
    - backend/app/services/stream_service.py
    - backend/app/api/deps.py
    - backend/app/api/router.py
    - backend/app/api/threads.py
    - backend/app/api/branches.py
    - backend/app/request_context.py
  modified:
    - backend/app/persistence/graph_repository.py
    - backend/app/errors/exceptions.py
    - backend/app/main.py

key-decisions:
  - "Child ltree path uses {parent.path}.child{n} where n = direct child count + 1"
  - "IntegrityError on concurrent fork replays via second transaction returning existing:true"
  - "request_id ContextVar moved to request_context.py to break circular import with api routes"

patterns-established:
  - "Every /api/v1 graph handler: Depends(get_current_user) + authorize_* + service/repo"
  - "STREAM_LOCK_ACTIVE details include branch_id, stream_started_at, hint"

requirements-completed: [IDEN-02, IDEN-03, BRAN-01, BRAN-02, BRAN-03, BRAN-04, BRAN-05]

duration: 20min
completed: 2026-05-30
---

# Phase 03 Plan 02: Graph HTTP API Core Summary

**Ownership-checked `/api/v1` graph API with transactional fork idempotency, stream-lock 409, and WARNING JSON authz audit on every 403**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-05-30T09:05:00Z
- **Completed:** 2026-05-30T09:25:36Z
- **Tasks:** 2
- **Files modified:** 14

## Accomplishments

- Authorization helpers emit structured WARNING audit logs on ownership violations (403, never 404 for wrong owner)
- `fork_from_message` runs in one transaction with row lock and in-transaction `is_streaming` re-check
- Mounted `/api/v1` routers: POST threads (201), GET branches keyset, POST fork (201/200), stream start/end stubs
- Pydantic DTOs for threads, branches, fork request/response with top-level `existing` flag

## Task Commits

Each task was committed atomically:

1. **Task 1: Authorization helpers + schemas + fork/stream services + fork_from_message repository** - `14d8684` (feat)
2. **Task 2: /api/v1 routers — threads, branch list, fork, stream stub + mount** - `007d42d` (feat)

## Files Created/Modified

- `backend/app/auth/authorization.py` - `authorize_thread_owner`, `authorize_branch_owner`, `emit_authz_denied`
- `backend/app/persistence/graph_repository.py` - `fork_from_message` with idempotency + stream lock
- `backend/app/services/fork_service.py` - Thin fork wrapper mapping to `ForkResponse`
- `backend/app/services/stream_service.py` - Stub stream lock set/clear on branch rows
- `backend/app/api/threads.py` - POST /threads creates thread + root branch (zero messages)
- `backend/app/api/branches.py` - List branches, fork, stream start/end with authz
- `backend/app/api/router.py` - Aggregates routers under `/api/v1`
- `backend/app/request_context.py` - Shared `request_id_ctx` for audit correlation
- `backend/app/main.py` - Mounts `api_router`

## Decisions Made

- Moved `request_id_ctx` out of `main.py` to avoid circular import when API routes need request IDs for audit
- Concurrent fork IntegrityError handled by replay transaction returning `existing: true`
- Stream lock error details always include retry hint per D-11

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Extract request_id_ctx to break circular import**
- **Found during:** Task 2 (API router mount)
- **Issue:** `branches.py` imported `request_id_ctx` from `main.py` while `main.py` imports `api_router` → ImportError
- **Fix:** Added `backend/app/request_context.py` and updated `main.py` + `branches.py` imports
- **Files modified:** backend/app/request_context.py, backend/app/main.py, backend/app/api/branches.py
- **Verification:** `uv run python -c "from app.main import app; ..."` passes
- **Committed in:** 007d42d (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Minimal structural addition required for import graph correctness; no behavior change.

## Issues Encountered

None beyond the circular import resolved inline.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Phase 3 HTTP handlers and services ready for 03-03 contract tests (authz sweep, stream lock, idempotent fork)
- OpenAPI `/docs` lists `/api/v1/threads`, fork, and stream routes
- Frontend IDEN-04 (`X-User-Id` client wiring) remains in 03-03 or parallel workstream

## Self-Check: PASSED

- FOUND: backend/app/auth/authorization.py
- FOUND: backend/app/api/branches.py
- FOUND: backend/app/services/fork_service.py
- FOUND: backend/app/persistence/graph_repository.py
- FOUND: 14d8684
- FOUND: 007d42d

---
*Phase: 03-identity-ownership-branch-fork-api*
*Completed: 2026-05-30*
