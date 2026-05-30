---
phase: 03-identity-ownership-branch-fork-api
plan: "03-01"
subsystem: database
tags: [fastapi, sqlalchemy, alembic, postgres, identity, error-envelope]

requires:
  - phase: 02-graph-persistence
    provides: baseline graph schema (threads, branches, edges, merge_events)
provides:
  - messages and fork_events tables with stream-lock branch columns
  - dev identity resolution via X-User-Id / DEV_USER_ID / DEFAULT_DEV_USER_ID
  - uniform AppError JSON envelope for Phase 3 routes
affects:
  - 03-02 branch-fork-api handlers
  - 03-03 fork integration tests

tech-stack:
  added: []
  patterns:
    - "CurrentUser Depends chain: header → settings.dev_user_id → DEFAULT_DEV_USER_ID"
    - "AppError factory + FastAPI exception handlers for {code, message, details}"
    - "request_id ContextVar middleware for audit correlation"

key-files:
  created:
    - backend/alembic/versions/0002_messages_fork_stream.py
    - backend/app/auth/dependencies.py
    - backend/app/errors/exceptions.py
    - backend/tests/test_identity.py
  modified:
    - backend/app/models/graph.py
    - backend/app/settings.py
    - backend/app/main.py
    - backend/tests/conftest.py
    - backend/tests/test_graph_schema.py
    - backend/README.md

key-decisions:
  - "Integration schema test runs alembic upgrade head before inspecting live tables"
  - "Dev-only GET /api/v1/me exposes identity resolution for tests and local debugging"

patterns-established:
  - "Fork idempotency via uq_fork_events_idempotency on (owner_id, source_branch_id, source_message_id, client_request_id)"
  - "Stream lock persisted on branches.is_streaming + stream_started_at"

requirements-completed: [IDEN-01, BRAN-02, BRAN-03, BRAN-04, BRAN-05]

duration: 25min
completed: 2026-05-30
---

# Phase 03 Plan 01: Schema Extensions & Dev Identity Summary

**Alembic 0002 adds messages/fork_events and branch stream-lock columns; dev identity resolves X-User-Id → DEV_USER_ID → default UUID with uniform AppError envelope**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-05-30T00:00:00Z
- **Completed:** 2026-05-30T00:25:00Z
- **Tasks:** 3
- **Files modified:** 14

## Accomplishments

- Extended graph models with `Message`, `ForkEvent`, and branch stream-lock columns
- Applied migration `0002_messages_fork_stream` to local Postgres (`alembic upgrade head` exit 0)
- Implemented `get_current_user` stub identity chain and error envelope handlers
- Added identity and schema tests (8 passing)

## Task Commits

Each task was committed atomically:

1. **Task 1: Message/ForkEvent models + branch stream columns + dev user settings** - `d2c54a2` (feat)
2. **Task 2: Alembic 0002 migration + conftest TRUNCATE + schema smoke test** - `404f6a5` (feat)
3. **Task 3: [BLOCKING] schema push + identity deps + error envelope + test_identity** - `ac47be4` (feat)

## Files Created/Modified

- `backend/app/models/graph.py` - Message, ForkEvent models; Branch stream columns
- `backend/app/settings.py` - DEFAULT_DEV_USER_ID and optional DEV_USER_ID
- `backend/alembic/versions/0002_messages_fork_stream.py` - Phase 3 DDL migration
- `backend/app/auth/dependencies.py` - CurrentUser and get_current_user
- `backend/app/errors/exceptions.py` - AppError and factory helpers
- `backend/app/main.py` - Exception handlers, request_id middleware, GET /api/v1/me
- `backend/tests/test_identity.py` - Header/env/default/malformed UUID coverage
- `backend/tests/test_graph_schema.py` - Metadata + live DB schema assertions
- `backend/tests/conftest.py` - TRUNCATE order includes fork_events, messages
- `backend/README.md` - Phase 3 schema & identity documentation

## Decisions Made

- Schema integration test upgrades to head before table inspection so it stays green once migration file lands
- Malformed `X-User-Id` returns 422 `VALIDATION_ERROR` via AppError factory (not 500)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Schema integration test upgrades Alembic before inspect**
- **Found during:** Task 2 (schema smoke test)
- **Issue:** Live DB at revision 0001 caused `test_graph_tables_exist_after_migration` to fail before Task 3 blocking push
- **Fix:** Call `command.upgrade(..., "head")` in integration test before inspecting tables
- **Files modified:** backend/tests/test_graph_schema.py
- **Verification:** `uv run pytest tests/test_graph_schema.py -q` passes
- **Committed in:** 404f6a5 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Test harness change only; migration and schema push unchanged.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Schema objects for BRAN-02–05 exist at revision `0002_messages_fork_stream`
- Identity dependency and error envelope ready for 03-02 HTTP handlers
- `GET /api/v1/me` available for local identity debugging

## Self-Check: PASSED

- FOUND: backend/alembic/versions/0002_messages_fork_stream.py
- FOUND: backend/app/auth/dependencies.py
- FOUND: backend/app/errors/exceptions.py
- FOUND: backend/tests/test_identity.py
- FOUND: d2c54a2
- FOUND: 404f6a5
- FOUND: ac47be4

---
*Phase: 03-identity-ownership-branch-fork-api*
*Completed: 2026-05-30*
