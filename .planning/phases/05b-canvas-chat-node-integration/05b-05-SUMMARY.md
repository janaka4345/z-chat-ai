---
phase: 05b-canvas-chat-node-integration
plan: "05b-05"
subsystem: ui
tags: [sse, fork, react-flow, canvas, shell-cutover, stream-lock]

# Dependency graph
requires:
  - phase: 05b-04
    provides: Two-column shell prep, breadcrumb overlay, mobile dagre layout, fitView registry
  - phase: 05b-03
    provides: useBranchMessageSegments and inherited prefix display
provides:
  - Live SSE + Composer in active ChatBranchNode only (CAN5B-05)
  - ForkButton on assistant rows with post-fork fitView (CAN5B-06)
  - useUpdateNodeInternals handle drift mitigation (D-18)
  - D-14 atomic cutover — two-column shell with ChatBranchCanvas on / (CAN5B-08)
affects: [05b-06, 05b-07]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "useMessageStream scoped to isActive node via undefined branchId when inactive"
    - "Smart SSE scroll — stick to bottom only within 100px threshold (D-10)"
    - "Fork success invalidates branches + messages then fitView child (D-03, D-09)"
    - "SHELL_LAYOUT two-column — transcript column removed atomically with live chat (D-14)"

key-files:
  created: []
  modified:
    - frontend/src/features/canvas/chat/chat-branch-node.tsx
    - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
    - frontend/src/features/canvas/fork-button.tsx
    - frontend/src/features/canvas/app-shell.tsx
    - frontend/src/features/canvas/shell.test.tsx

key-decisions:
  - "useMessageStream called inside ChatBranchNode with branchId undefined when inactive — single hook site, no duplicate streams"
  - "Task 3 handle drift bundled with Task 1 node commit — same file, same verification gate"
  - "D-14 cutover removes transcript slot/sheet in same branch as 05b-04 prep per merge gate"

patterns-established:
  - "Active node: Composer + StreamLockStrip + streaming bubble at node bottom"
  - "ForkButton on local assistant rows only; fork ports for navigation after children exist"
  - "updateNodeInternals on segments, isActive, childrenByForkMessage, and debounced scroll rAF"

requirements-completed: [CAN5B-05, CAN5B-06, CAN5B-08]

# Metrics
duration: 35min
completed: 2026-06-13
---

# Phase 5b Plan 05: Live Chat + D-14 Cutover Summary

**Active-node SSE with stream lock, ForkButton create flow, handle drift mitigation, and atomic two-column ChatBranchCanvas cutover on `/`**

## Performance

- **Duration:** ~35 min
- **Started:** 2026-06-13T23:40:00Z
- **Completed:** 2026-06-13T23:50:00Z
- **Tasks:** 4
- **Files modified:** 5

## Accomplishments

- `useMessageStream` + `Composer` + `StreamLockStrip` wired only in active `ChatBranchNode` with smart 100px scroll threshold
- `ForkButton` on local assistant rows; invalidates branches + messages; `fitView` child on success
- `useUpdateNodeInternals` on segment/scroll/active changes for fork port edge alignment (D-18)
- `SHELL_LAYOUT` flipped to `two-column`; `ChatBranchCanvas` on `/`; transcript column/sheet removed (D-14)

## Task Commits

Each task was committed atomically:

1. **Task 1: SSE + composer + stream lock in active ChatBranchNode** — `b1f2c00` (feat) — includes Task 3 `useUpdateNodeInternals` in same files
2. **Task 2: ForkButton in assistant rows + post-fork activate and fitView** — `2e1038f` (feat)
3. **Task 3: useUpdateNodeInternals for handle drift (D-18)** — included in `b1f2c00` (same node file as Task 1)
4. **Task 4: D-14 atomic cutover** — `5b3d31e` (feat)

## Files Created/Modified

- `frontend/src/features/canvas/chat/chat-branch-node.tsx` — SSE, composer, fork affordance, handle drift, streaming UI
- `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` — threadId/setActiveBranchId/onForkSuccess wiring
- `frontend/src/features/canvas/fork-button.tsx` — messages invalidation + onSuccess fitView callback
- `frontend/src/features/canvas/app-shell.tsx` — two-column cutover, ChatBranchCanvas, transcript removed
- `frontend/src/features/canvas/shell.test.tsx` — History + main landmarks only

## Decisions Made

- Bundled Task 3 handle drift into Task 1 commit because both modify `chat-branch-node.tsx` atomically
- Kept `transcript-panel.tsx` module for 05b-06 merge-back extraction (D-15 deferred deletion)
- Wrapped `onActiveBranchChange` for `setActiveBranchId` type compatibility (`number | undefined`)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05b-06 can wire merge-back into child node header and delete `/ui-new` sandbox
- 05b-07 golden-path tests should target canvas-primary `/` with live SSE/fork
- Plans 05b-04 and 05b-05 ready for same PR merge per D-14 gate

## Self-Check: PASSED

- FOUND: `.planning/phases/05b-canvas-chat-node-integration/05b-05-SUMMARY.md`
- FOUND: commit `b1f2c00`
- FOUND: commit `2e1038f`
- FOUND: commit `5b3d31e`
- FOUND: `useUpdateNodeInternals` in `chat-branch-node.tsx`
- FOUND: `SHELL_LAYOUT = 'two-column'` in `app-shell.tsx`

---
*Phase: 05b-canvas-chat-node-integration*
*Completed: 2026-06-13*
