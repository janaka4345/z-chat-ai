---
phase: 05-canvas-ui-shell-topology-navigation
plan: "05-01"
subsystem: api
tags: [fastapi, vitest, react-flow, tanstack-query, sse, keyset-pagination]

requires:
  - phase: 04-ai-streaming-context-merge-pipeline
    provides: merge_block messages, SSE stream endpoint, merge_events queue
provides:
  - Owner-scoped GET /threads, /branches/{id}/messages, /merge-events/{id}
  - Canvas npm stack (@xyflow/react, @dagrejs/dagre) and shadcn shell primitives
  - Vite dev proxy for same-origin /api/v1
  - Query key factory and Wave 0 Vitest/pytest scaffolds
affects:
  - 05-02-canvas-ui-shell-topology-navigation
  - 05-03-canvas-ui-shell-topology-navigation
  - 05-04-canvas-ui-shell-topology-navigation

tech-stack:
  added: ["@xyflow/react@12.11.0", "@dagrejs/dagre@3.0.0", "sonner", "vaul"]
  patterns: ["keyset pagination on read routes", "readSseJson SSE parser", "depth-collapse pre-filter"]

key-files:
  created:
    - backend/app/api/merge_events.py
    - backend/tests/test_api_read_routes.py
    - frontend/src/lib/query-keys.ts
    - frontend/src/features/canvas/depth-collapse.ts
    - frontend/src/features/canvas/test-fixtures.ts
    - frontend/src/features/canvas/depth-collapse.test.ts
    - frontend/src/lib/api-client.stream.test.ts
    - frontend/src/features/canvas/branch-canvas.test.tsx
  modified:
    - backend/app/persistence/graph_repository.py
    - backend/app/api/threads.py
    - backend/app/api/branches.py
    - frontend/vite.config.ts
    - frontend/src/lib/api-client.ts
    - frontend/src/routes/__root.tsx

key-decisions:
  - "Linear-chain synthetic fixture (path 1.1.1…) for 120-node collapse testing"
  - "Merge event GET returns 403 for non-owner (no existence leak)"

patterns-established:
  - "Query keys: threads, branches(threadId), messages(branchId), mergeEvent(id)"
  - "Depth collapse: branchDepth via path segment count; CANVAS_COLLAPSE_DEPTH = 3"

requirements-completed: [CAN-06, MRG-04]

duration: 45min
completed: 2026-06-03
---

# Phase 5 Plan 01: Wave 0 Read APIs and Canvas Prerequisites Summary

**Owner-scoped read APIs for threads/messages/merge status, canvas npm stack with dev proxy, and Vitest/pytest Wave 0 scaffolds**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-06-03T12:35:00Z
- **Completed:** 2026-06-03T13:21:00Z
- **Tasks:** 3
- **Files modified:** 24

## Accomplishments

- Three GET routes with keyset pagination and owner checks unblock History rail, Transcript, and merge polling (D-14)
- `@xyflow/react`, `@dagrejs/dagre`, and shadcn drawer/sheet/textarea/sonner installed; Vite `/api/v1` proxy enables same-origin SSE in dev
- Query key factory, depth-collapse pure functions, SSE parser, and 120-node synthetic fixture with render-count test scaffold

## Task Commits

1. **Task 1: Backend read routes + repository methods + pytest** - `eeb1507` (feat)
2. **Task 2: Install canvas deps, shadcn primitives, Vite API proxy** - `cc4c3e8` (feat)
3. **Task 3: Query keys + Wave 0 Vitest scaffolds** - `de4e932` (feat)

**Plan metadata:** pending (docs commit)

## Files Created/Modified

- `backend/app/api/merge_events.py` - GET merge-event status with owner join
- `backend/app/persistence/graph_repository.py` - list_threads_keyset, list_messages_keyset, get_merge_event_for_owner
- `backend/tests/test_api_read_routes.py` - authz, merge_block, pagination contracts
- `frontend/vite.config.ts` - dev proxy `/api/v1` → backend
- `frontend/src/lib/query-keys.ts` - TanStack Query key factory (D-21)
- `frontend/src/features/canvas/depth-collapse.ts` - CANVAS_COLLAPSE_DEPTH filter
- `frontend/src/lib/api-client.ts` - readSseJson SSE parser (D-22)

## Decisions Made

- Synthetic branch tree uses linear chaining so depth exceeds collapse threshold for CAN-04 fixture testing
- Non-owner merge-event lookup returns 403 via existing forbidden() pattern (T-05-02)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Linear synthetic tree for depth-collapse fixture**
- **Found during:** Task 3
- **Issue:** BFS parent selection produced shallow paths; 120-node fixture did not trigger collapse
- **Fix:** Chain each new branch from the most recently created parent
- **Files modified:** `frontend/src/features/canvas/test-fixtures.ts`
- **Verification:** depth-collapse Vitest passes with visible count < 120
- **Committed in:** `de4e932`

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Required for collapse test correctness; no scope creep.

## Issues Encountered

- Backend pytest skipped (7 tests) — Postgres unavailable in executor environment; code structure verified, tests run when DB is up
- shadcn CLI prompted for button overwrite — resolved with `--overwrite` flag

## User Setup Required

None - no external service configuration required.

## Known Stubs

| File | Line | Reason |
|------|------|--------|
| `frontend/src/features/canvas/branch-canvas.test.tsx` | `it.skip` | BranchCanvas component lands in 05-03; documents <30 render-count target |

## Next Phase Readiness

- 05-02 can wire History/Transcript to new GET routes via TanStack Query
- 05-03 completes BranchCanvas, full depth-collapse integration, and un-skips render-count test
- Run `uv run pytest tests/test_api_read_routes.py -q` with Postgres up before Wave 1

## Self-Check: PASSED

- FOUND: backend/app/api/merge_events.py
- FOUND: backend/tests/test_api_read_routes.py
- FOUND: frontend/src/lib/query-keys.ts
- FOUND: frontend/src/features/canvas/depth-collapse.ts
- FOUND: eeb1507
- FOUND: cc4c3e8
- FOUND: de4e932

---
*Phase: 05-canvas-ui-shell-topology-navigation*
*Completed: 2026-06-03*
