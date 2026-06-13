---
phase: 05b-canvas-chat-node-integration
plan: "05b-06"
subsystem: ui
tags: [merge-back, depth-collapse, canvas, cleanup, react-flow]

# Dependency graph
requires:
  - phase: 05b-05
    provides: Live SSE, ForkButton, D-14 cutover to ChatBranchCanvas on /
provides:
  - Merge-back control stack in active child node header with MRG-04 poll/DLQ parity (CAN5B-07)
  - Depth-collapse chevron on 360×480 chat node headers (CAN5B-02 depth requirement on chat nodes)
  - Deprecated compact canvas, transcript panel, and /ui-new sandbox removed (CAN5B-11)
affects: [05b-07]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "MergeBackControl + useMergePoll + DLQ/retry banners in active child ChatBranchNode header"
    - "D-03 invalidation: parent messages (hook), child messages + branches (node effect) on merge success"
    - "hasCollapsedChildren on ChatBranchNodeData via branchHasCollapsedDescendants"
    - "expandedBranchIds toggle wired from ChatBranchCanvas to header chevron"

key-files:
  created: []
  modified:
    - frontend/src/features/canvas/chat/chat-branch-node.tsx
    - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
    - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
    - frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts
    - frontend/src/features/canvas/constants.ts
    - frontend/src/routeTree.gen.ts
  deleted:
    - frontend/src/features/canvas/branch-canvas.tsx
    - frontend/src/features/canvas/branch-node.tsx
    - frontend/src/features/canvas/transcript-panel.tsx
    - frontend/src/features/canvas/hooks/use-branch-graph.ts
    - frontend/src/features/canvas/lib/graph-layout.ts
    - frontend/src/features/new-ui/**
    - frontend/src/routes/ui-new.tsx

key-decisions:
  - "Merge UX lifted from TranscriptPanel patterns into active child node header only — hidden on root branch"
  - "Depth-collapse chevron reuses Phase 5 header-right placement on chat nodes"
  - "Legacy compact canvas stack deleted with use-branch-graph and graph-layout helpers"

patterns-established:
  - "Single production canvas path: / → AppShell → ChatBranchCanvas"
  - "merge_block rows render via existing MergeBlockMessage in segment list"

requirements-completed: [CAN5B-07, CAN5B-11]

# Metrics
duration: 25min
completed: 2026-06-13
---

# Phase 5b Plan 06: Merge-Back + Depth-Collapse + Cleanup Summary

**Merge-back with MRG-04 parity in child node headers, depth-collapse chevrons on chat nodes, and deprecated prototype paths removed for a single `/` canvas**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-13T23:52:00Z
- **Completed:** 2026-06-14T00:02:00Z
- **Tasks:** 3
- **Files modified:** 6 modified, 22 deleted

## Accomplishments

- Active child `ChatBranchNode` header shows `MergeBackControl`, poll, DLQ banner, and retry inline with amber merge cues only
- `merge_block` messages continue rendering in segment list via `MergeBlockMessage` ("Merged from branch" + mono metadata)
- Depth-collapse chevron on chat node headers toggles `expandedBranchIds` and re-layouts via `filterBranchesForCollapse`
- Deleted `/ui-new`, `features/new-ui/`, compact `branch-canvas`, `branch-node`, and `transcript-panel` — `routeTree.gen.ts` regenerated

## Task Commits

Each task was committed atomically:

1. **Task 1: Merge-back control stack in child node header** — `bb98967` (feat)
2. **Task 2: Depth-collapse chevron on chat node headers** — `046d04f` (feat)
3. **Task 3: Delete deprecated modules and /ui-new route** — `4bf9c7a` (chore)

## Files Created/Modified

- `frontend/src/features/canvas/chat/chat-branch-node.tsx` — merge stack, DLQ/retry UX, collapse chevron
- `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` — `onToggleExpand` wiring, collapse options in layout
- `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` — `hasCollapsedChildren` on node data
- `frontend/src/features/canvas/constants.ts` — removed unused `NODE_W`/`NODE_H`
- `frontend/src/routeTree.gen.ts` — `/ui-new` route removed (build-generated)

## Decisions Made

- Chevron UI landed in Task 1 commit (same `chat-branch-node.tsx` file) while graph wiring committed in Task 2
- Deleted `use-branch-graph.ts` and `graph-layout.ts` with compact canvas — no remaining consumers

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05b-07 golden-path Vitest + manual QA can target single `/` canvas with merge-back and depth-collapse
- No parallel prototype paths remain

## Self-Check: PASSED

- FOUND: `.planning/phases/05b-canvas-chat-node-integration/05b-06-SUMMARY.md`
- FOUND: commit `bb98967`
- FOUND: commit `046d04f`
- FOUND: commit `4bf9c7a`
- FOUND: `MergeBackControl` in `chat-branch-node.tsx`
- FOUND: no `ui-new` in `routeTree.gen.ts`

---
*Phase: 05b-canvas-chat-node-integration*
*Completed: 2026-06-13*
