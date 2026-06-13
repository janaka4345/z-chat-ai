---
phase: 05b-canvas-chat-node-integration
plan: "05b-04"
subsystem: ui
tags: [react-flow, dagre, canvas, breadcrumbs, responsive, shell-layout]

# Dependency graph
requires:
  - phase: 05b-02
    provides: ChatBranchCanvas host with React Flow and fitView
  - phase: 05b-03
    provides: ChatBranchNode with message segments and ancestor prefetch
provides:
  - SHELL_LAYOUT gate with two-column grid tokens prepared (D-14)
  - CanvasBreadcrumbOverlay on ChatBranchCanvas with unified navigateToBranch
  - HistoryRail branch selection triggers fitView via canvas registry (CAN5B-09)
  - Mobile active node width min(360px, calc(100vw - 32px)) with dagre re-layout (CAN5B-10)
affects: [05b-05, 05b-06]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "SHELL_LAYOUT three-column default until 05b-05 atomic cutover (D-14)"
    - "registerCanvasFitView + navigateToBranch shared by canvas, history, breadcrumbs"
    - "layoutVisibleChatBranchGraph accepts per-node width map for mobile active branch"

key-files:
  created:
    - frontend/src/features/canvas/lib/branch-navigation.ts
    - frontend/src/features/canvas/hooks/use-mobile-chat-layout.ts
  modified:
    - frontend/src/features/canvas/app-shell.tsx
    - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
    - frontend/src/features/canvas/chat/chat-branch-node.tsx
    - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
    - frontend/src/features/canvas/history-rail.tsx
    - frontend/src/features/canvas/navigation.test.ts
    - frontend/src/features/canvas/constants.ts

key-decisions:
  - "SHELL_LAYOUT defaults to three-column — transcript column and BranchCanvas remain on / until 05b-05"
  - "Canvas fitView registry lets HistoryRail trigger fitView without React Flow context"
  - "Mobile layout re-runs dagre when activeBranchId or viewport width changes below 768px"

patterns-established:
  - "CanvasBreadcrumbOverlay: absolute z-20 strip with BranchBreadcrumbs above React Flow field"
  - "navigateToBranch(setActiveBranchId, id) = URL sync + optional registered fitView"

requirements-completed: [CAN5B-09, CAN5B-10]

# Metrics
duration: 25min
completed: 2026-06-13
---

# Phase 5b Plan 04: Shell Prep + Breadcrumb Overlay + Mobile Width Summary

**Two-column shell grid prepared behind SHELL_LAYOUT gate, breadcrumb overlay with unified fitView navigation on ChatBranchCanvas, and mobile active-node dagre re-layout — transcript column still active until 05b-05 cutover**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-13T23:25:00Z
- **Completed:** 2026-06-13T23:35:00Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- `SHELL_LAYOUT` gate with extracted two-column desktop/tablet grid classes; three-column shell unchanged on `/` (D-14)
- `CanvasBreadcrumbOverlay` renders `BranchBreadcrumbs` above ChatBranchCanvas with `navigateToBranch` + fitView (CAN5B-09)
- `HistoryRail` branch rows use `navigateToBranch` for URL sync + registered canvas fitView
- Mobile active node width `min(360px, calc(100vw - 32px))` with parameterized dagre layout and `useUpdateNodeInternals` (CAN5B-10)

## Task Commits

Each task was committed atomically:

1. **Task 1: Prepare two-column shell grid CSS** - `0f91bbd` (feat)
2. **Task 2: Breadcrumb canvas overlay + HistoryRail fitView** - `28b9cde` (feat)
3. **Task 3: Mobile active node width + dagre re-layout** - `56ed330` (feat)

## Files Created/Modified

- `frontend/src/features/canvas/app-shell.tsx` - SHELL_LAYOUT gate, two-column grid token exports
- `frontend/src/features/canvas/lib/branch-navigation.ts` - navigateToBranch, fitView registry, shared handlers
- `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` - Breadcrumb overlay, unified nav, mobile layout pass
- `frontend/src/features/canvas/history-rail.tsx` - navigateToBranch on branch row select
- `frontend/src/features/canvas/hooks/use-mobile-chat-layout.ts` - <768px breakpoint + width compute
- `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` - Per-node dimension map for dagre
- `frontend/src/features/canvas/chat/chat-branch-node.tsx` - Dynamic nodeWidth prop
- `frontend/src/features/canvas/navigation.test.ts` - History + fitView registry tests
- `frontend/src/features/canvas/constants.ts` - MOBILE_CHAT_BREAKPOINT_PX

## Decisions Made

- Kept `SHELL_LAYOUT = 'three-column'` so `/` still shows transcript + BranchCanvas until 05b-05 atomic cutover
- FitView registry pattern decouples HistoryRail from React Flow provider tree
- Mobile dagre re-layout keyed on activeBranchId + viewport width, not just topology

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

| File | Stub | Reason | Resolved by |
|------|------|--------|-------------|
| `app-shell.tsx` | `SHELL_LAYOUT` still `three-column` | D-14 cutover deferred | 05b-05 Task 4 |
| `app-shell.tsx` | `CanvasSlot` still uses `BranchCanvas` | Live SSE/fork not wired | 05b-05 |
| `chat-branch-node.tsx` | Composer `onSend` optional | Live chat wiring deferred | 05b-05 |

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05b-05 can flip `SHELL_LAYOUT` to `two-column`, swap `ChatBranchCanvas` into `CanvasSlot`, remove transcript column/sheet, and wire live SSE
- Breadcrumb overlay and mobile layout already live on `ChatBranchCanvas` for dev/gated routes
- Plans 05b-04 and 05b-05 must merge in same PR per D-14 merge gate

## Self-Check: PASSED

- FOUND: `.planning/phases/05b-canvas-chat-node-integration/05b-04-SUMMARY.md`
- FOUND: commit `0f91bbd`
- FOUND: commit `28b9cde`
- FOUND: commit `56ed330`
- FOUND: `frontend/src/features/canvas/lib/branch-navigation.ts`
- FOUND: `frontend/src/features/canvas/hooks/use-mobile-chat-layout.ts`

---
*Phase: 05b-canvas-chat-node-integration*
*Completed: 2026-06-13*
