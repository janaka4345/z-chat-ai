---
phase: 05-canvas-ui-shell-topology-navigation
plan: "05-03"
subsystem: ui
tags: [react-flow, dagre, xyflow, depth-collapse, minimap, breadcrumbs, vitest]

requires:
  - phase: 05-canvas-ui-shell-topology-navigation
    plan: "05-02"
    provides: URL-synced activeBranchId, AppShell landmarks, branches query
provides:
  - React Flow branch canvas with dagre L→R layout and depth-collapse
  - Minimap click-to-jump and breadcrumb path navigation
  - Pure graph utilities (layout, collapse filter, ancestry path)
affects:
  - 05-04-canvas-ui-shell-topology-navigation
  - 05-05-canvas-ui-shell-topology-navigation

tech-stack:
  added: []
  patterns:
    - "filterBranchesForCollapse → buildBranchFlowElements → layoutBranchGraph pipeline"
    - "useBranchGraph memoizes layout on topology key only (not streaming)"
    - "BranchCanvas onlyRenderVisibleElements + collapsed node count test"

key-files:
  created:
    - frontend/src/features/canvas/branch-canvas.tsx
    - frontend/src/features/canvas/branch-node.tsx
    - frontend/src/features/canvas/canvas-minimap.tsx
    - frontend/src/features/canvas/branch-breadcrumbs.tsx
    - frontend/src/features/canvas/hooks/use-branch-graph.ts
    - frontend/src/features/canvas/lib/graph-layout.ts
    - frontend/src/features/canvas/lib/depth-collapse.ts
    - frontend/src/features/canvas/lib/branch-path.ts
    - frontend/src/features/canvas/constants.ts
    - frontend/src/features/canvas/navigation.test.ts
  modified:
    - frontend/src/features/canvas/app-shell.tsx
    - frontend/src/features/canvas/branch-canvas.test.tsx
    - frontend/src/features/canvas/depth-collapse.test.ts

key-decisions:
  - "Canvas-area breadcrumbs optional; exported BranchBreadcrumbs for 05-04 transcript header (D-08)"
  - "Chevron on nodes with hidden descendants toggles expandedBranchIds (D-03 discretion)"
  - "fitView 180ms with prefers-reduced-motion guard (D-04)"

patterns-established:
  - "Navigation: canvas node, minimap, and breadcrumb handlers all call setActiveBranchId"
  - "Render-count: 120-node linear fixture mounts 3 nodes when collapse depth is 3"

requirements-completed: [CAN-03, CAN-04, CAN-05, CAN-07]

duration: 50min
completed: 2026-06-04
---

# Phase 5 Plan 03: Branch Topology Canvas Summary

**React Flow canvas with dagre layout, depth-collapse, minimap jump, and URL-synced breadcrumbs wired into AppShell**

## Performance

- **Duration:** ~50 min
- **Started:** 2026-06-04T20:15:00Z
- **Completed:** 2026-06-04T21:05:00Z
- **Tasks:** 3
- **Files modified:** 16

## Accomplishments

- Branch topology renders as non-draggable L→R dagre nodes with teal active ring (CAN-03, D-01)
- Depth-collapse at depth 3 plus `onlyRenderVisibleElements`; 120-node fixture mounts 3 DOM nodes (CAN-04)
- Minimap click sets active branch; navigation tests document single-click re-entry (CAN-05, CAN-07, D-07)
- `BranchBreadcrumbs` exported; canvas slot shows path when a thread is selected (D-08 partial — transcript header in 05-04)

## Task Commits

1. **Task 1: Pure graph utilities** - `59aeb3a` (feat)
2. **Task 2: BranchNode, BranchCanvas, MiniMap, use-branch-graph** - `6059e64` (feat)
3. **Task 3: Breadcrumbs + navigation sync + AppShell wiring** - `29b747c` (feat)

**Plan metadata:** `docs(05-03)` commit after task commits

## Files Created/Modified

- `frontend/src/features/canvas/lib/graph-layout.ts` - dagre LR layout and branch→React Flow elements
- `frontend/src/features/canvas/lib/depth-collapse.ts` - CANVAS_COLLAPSE_DEPTH filter and expand detection
- `frontend/src/features/canvas/lib/branch-path.ts` - `buildBreadcrumbPath` root→active chain
- `frontend/src/features/canvas/branch-canvas.tsx` - React Flow host, fitView, empty/error states
- `frontend/src/features/canvas/branch-node.tsx` - memoized custom node with expand chevron
- `frontend/src/features/canvas/canvas-minimap.tsx` - MiniMap click-to-select
- `frontend/src/features/canvas/branch-breadcrumbs.tsx` - segment navigation (exported for 05-04)
- `frontend/src/features/canvas/app-shell.tsx` - BranchCanvas in main slot

## Decisions Made

- Layout recomputes on branch id set + `expandedBranchIds` only, not on active branch or streaming
- Canvas breadcrumbs shown when thread loaded; transcript-header placement deferred to 05-04 per plan note

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- Vitest plan flag `-x` unsupported in Vitest 4.1.5; ran tests without it
- jsdom required `ResizeObserver` and `matchMedia` mocks for React Flow tests

## User Setup Required

None.

## Known Stubs

| File | Reason |
|------|--------|
| Transcript header | `BranchBreadcrumbs` not mounted above transcript until 05-04 (CAN-06 full placement) |

## Next Phase Readiness

- 05-04 can import `BranchBreadcrumbs` into TranscriptHeader and wire SSE transcript + composer
- Fork auto-switch (D-06) remains 05-04 scope

## Self-Check: PASSED

- FOUND: frontend/src/features/canvas/branch-canvas.tsx
- FOUND: frontend/src/features/canvas/lib/graph-layout.ts
- FOUND: frontend/src/features/canvas/branch-breadcrumbs.tsx
- FOUND: 59aeb3a
- FOUND: 6059e64
- FOUND: 29b747c

---
*Phase: 05-canvas-ui-shell-topology-navigation*
*Completed: 2026-06-04*
