---
phase: 05b-canvas-chat-node-integration
plan: "05b-01"
subsystem: api
tags: [fastapi, sqlalchemy, pydantic, pytest, typescript, branch-lineage]

# Dependency graph
requires:
  - phase: 03-identity-ownership-branch-fork-api
    provides: fork_events table and POST /branches/{id}/fork
provides:
  - fork_source_message_id on GET /threads/{id}/branches
  - BranchSummary type with fork_source_message_id
  - pytest coverage for branch list lineage
affects: [05b-canvas-chat-node-integration wave 1+]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "LEFT JOIN fork_events on child_branch_id in list_branches_keyset"
    - "Explicit model_copy mapping for join-derived fields in API routes"

key-files:
  created: []
  modified:
    - backend/app/schemas/branches.py
    - backend/app/persistence/graph_repository.py
    - backend/app/api/branches.py
    - backend/tests/test_api_read_routes.py
    - backend/tests/test_branch_cursor.py
    - frontend/src/lib/api-client.ts
    - frontend/src/features/canvas/test-fixtures.ts

key-decisions:
  - "Use model_copy(update=...) to map join-derived fork_source_message_id onto BranchResponse"
  - "Return list[tuple[Branch, UUID | None]] from list_branches_keyset for explicit lineage mapping"

patterns-established:
  - "Branch list enrichment via OUTER JOIN fork_events.child_branch_id without changing pagination or auth"

requirements-completed: [CAN5B-01]

# Metrics
duration: 15min
completed: 2026-06-13
---

# Phase 5b Plan 01: Branch List Lineage Summary

**GET /threads/{id}/branches now returns fork_source_message_id via fork_events LEFT JOIN, with matching BranchSummary type and pytest coverage**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-06-13T17:32:00Z
- **Completed:** 2026-06-13T17:35:00Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- Added nullable `fork_source_message_id` to `BranchResponse` and `BranchSummary`
- Enriched `list_branches_keyset` with OUTER JOIN on `fork_events.child_branch_id`
- Mapped join field explicitly in `list_thread_branches` (root branches → null)
- Added `test_list_branches_includes_fork_source_message_id` using real fork API

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend BranchResponse schema and GraphRepository list join** - `bfbe5f7` (feat)
2. **Task 2: Map lineage in API route + pytest + frontend BranchSummary** - `1f8e700` (feat)

## Files Created/Modified

- `backend/app/schemas/branches.py` - Added `fork_source_message_id` field
- `backend/app/persistence/graph_repository.py` - OUTER JOIN fork_events in keyset list query
- `backend/app/api/branches.py` - Map tuple rows to BranchResponse with lineage
- `backend/tests/test_api_read_routes.py` - New lineage assertion test
- `backend/tests/test_branch_cursor.py` - Updated for tuple return type
- `frontend/src/lib/api-client.ts` - BranchSummary type extension
- `frontend/src/features/canvas/test-fixtures.ts` - Fixture field for tsc
- `frontend/src/features/canvas/navigation.test.ts` - Test helper field
- `frontend/src/features/canvas/lib/branch-path.test.ts` - Test helper field

## Decisions Made

- Used Pydantic `model_copy(update=...)` instead of invalid `model_validate(..., update=...)` for join field mapping
- Updated canvas test fixtures with `fork_source_message_id: null` to keep `tsc --noEmit` green

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed Pydantic model_validate update kwarg**
- **Found during:** Task 2 (list_thread_branches mapping)
- **Issue:** `BranchResponse.model_validate(branch, update={...})` raises TypeError in Pydantic v2
- **Fix:** Chain `model_validate(branch).model_copy(update={"fork_source_message_id": ...})`
- **Files modified:** `backend/app/api/branches.py`
- **Verification:** `pytest tests/test_api_read_routes.py` passes
- **Committed in:** `1f8e700`

**2. [Rule 3 - Blocking] Updated canvas test fixtures for new BranchSummary field**
- **Found during:** Task 2 (`pnpm exec tsc --noEmit`)
- **Issue:** BranchSummary helpers in canvas tests missing required field
- **Fix:** Added `fork_source_message_id: null` to test fixtures and helpers
- **Files modified:** `test-fixtures.ts`, `navigation.test.ts`, `branch-path.test.ts`
- **Verification:** `pnpm exec tsc --noEmit` passes
- **Committed in:** `1f8e700`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Required for API correctness and TypeScript compile; no scope creep.

## Issues Encountered

None beyond deviations above.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CAN5B-01 complete; Wave 1 frontend plans (message-anchored edges, segment composition) unblocked
- Client can read `fork_source_message_id` from branch list for `sourceHandle: fork-{messageId}` wiring

## Self-Check: PASSED

- FOUND: `.planning/phases/05b-canvas-chat-node-integration/05b-01-SUMMARY.md`
- FOUND: commit `bfbe5f7`
- FOUND: commit `1f8e700`

---
*Phase: 05b-canvas-chat-node-integration*
*Completed: 2026-06-13*
