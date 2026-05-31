---
phase: 03-identity-ownership-branch-fork-api
plan: "03-03"
subsystem: testing
tags: [pytest, httpx, vitest, authz, fork, api-client]

requires:
  - phase: 03-02
    provides: /api/v1 graph routes, authorization audit, fork idempotency
provides:
  - Parametrized authz contract tests covering stream/end routes
  - BRAN-01 through BRAN-05 integration tests via httpx ASGITransport
  - Frontend apiFetch with VITE_DEV_USER_ID → X-User-Id header wiring
  - Phase 3 API route and error-code documentation in backend README
affects:
  - Phase 5 UI (consumes apiFetch + documented error codes)

tech-stack:
  added: []
  patterns:
    - "api_client fixture seeds app.state.session_factory for httpx integration tests"
    - "seed_thread_with_message helper for fork contract tests"
    - "apiFetch resolves base URL from window.origin or SERVER_URL"

key-files:
  created:
    - backend/tests/test_api_authz.py
    - backend/tests/test_api_threads.py
    - backend/tests/test_api_fork.py
    - frontend/src/lib/api-client.ts
    - frontend/src/lib/api-client.test.ts
  modified:
    - backend/tests/conftest.py
    - backend/app/api/deps.py
    - backend/app/persistence/graph_repository.py
    - backend/app/services/stream_service.py
    - frontend/src/env.ts
    - backend/README.md

key-decisions:
  - "POST /threads authz sweep verifies owner can create (201); cross-owner 403 applies to resource routes"
  - "Audit test patches audit_log.warning to assert WARNING JSON payload fields"

patterns-established:
  - "Integration tests commit API session after each request via get_db_session"
  - "Repository fork/stream writes use _managed_transaction for nested savepoints after authorize reads"

requirements-completed: [IDEN-02, IDEN-03, IDEN-04, BRAN-01, BRAN-02, BRAN-03, BRAN-04, BRAN-05]

duration: 25min
completed: 2026-05-30
---

# Phase 03 Plan 03: API Contract Tests & Frontend Identity Summary

**Parametrized httpx authz sweep, BRAN fork/thread integration tests, and frontend `apiFetch` attaching `X-User-Id` from `VITE_DEV_USER_ID`**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-05-30T09:20:00Z
- **Completed:** 2026-05-30T09:45:00Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- Authz sweep returns 403 `FORBIDDEN` for non-owner on GET branches, fork, stream/start, and stream/end
- `test_forbidden_emits_audit` asserts WARNING JSON with `request_id`, `attempted_user_id`, `owner_id`
- Fork tests cover assistant fork, lineage, stream lock 409, concurrent idempotency, user-message rejection, missing `client_request_id`
- `apiFetch` + Vitest verify `X-User-Id` header attachment/omission; README documents `/api/v1` routes and error codes

## Task Commits

1. **Task 1: Backend contract tests — authz sweep, threads, fork paths** - `5536b74` (test)
2. **Task 2: Frontend api-client + env + README API docs** - `80d211c` (feat)

## Files Created/Modified

- `backend/tests/test_api_authz.py` - Parametrized non-owner 403 sweep + audit JSON test
- `backend/tests/test_api_threads.py` - Empty transcript on thread create
- `backend/tests/test_api_fork.py` - Fork, stream lock, idempotency, validation tests
- `backend/tests/conftest.py` - `api_client`, `seed_thread_with_message`, owner/non-owner UUIDs
- `frontend/src/lib/api-client.ts` - Shared fetch wrapper with dev identity header
- `frontend/src/lib/api-client.test.ts` - Vitest header attachment tests
- `frontend/src/env.ts` - Optional `VITE_DEV_USER_ID` UUID validation
- `backend/README.md` - Phase 3 API route table and error codes

## Decisions Made

- POST `/threads` in authz parametrization asserts owner 201 (no cross-owner resource to deny); other four routes assert non-owner 403
- Audit log assertion uses `patch("app.auth.authorization.audit_log.warning")` because pytest caplog did not capture the `authz.audit` logger in this environment

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Session not committed after API requests**
- **Found during:** Task 1 (fork lineage test)
- **Issue:** `get_db_session` yielded session without commit; fork_events invisible to test DB reads
- **Fix:** Commit on success / rollback on error in `backend/app/api/deps.py`
- **Files modified:** `backend/app/api/deps.py`
- **Commit:** `5536b74`

**2. [Rule 1 - Bug] Nested transaction conflict after authorize reads**
- **Found during:** Task 1 (fork and stream handlers)
- **Issue:** Implicit transaction from authorize queries blocked `session.begin()` in fork/stream services
- **Fix:** Added `_managed_transaction` helper using savepoints when session already in transaction
- **Files modified:** `backend/app/persistence/graph_repository.py`, `backend/app/services/stream_service.py`
- **Commit:** `5536b74`

---

**Total deviations:** 2 auto-fixed (2 bugs)
**Impact on plan:** Required for contract tests to pass against real Postgres; no scope creep.

## Issues Encountered

- `ASGITransport` in httpx 0.28 lacks `lifespan` kwarg — initialized `app.state.session_factory` manually in `api_client` fixture instead

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 3 success criteria 1–6 covered by automated `test_api_*` + frontend vitest
- Phase 4 can wire SSE streaming against documented stub stream routes and `apiFetch` client

## Self-Check: PASSED

- FOUND: backend/tests/test_api_authz.py
- FOUND: backend/tests/test_api_threads.py
- FOUND: backend/tests/test_api_fork.py
- FOUND: frontend/src/lib/api-client.ts
- FOUND: frontend/src/lib/api-client.test.ts
- FOUND: commit 5536b74
- FOUND: commit 80d211c

---
*Phase: 03-identity-ownership-branch-fork-api*
*Completed: 2026-05-30*
