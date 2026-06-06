---
phase: 05-canvas-ui-shell-topology-navigation
plan: "05-02"
subsystem: ui
tags: [tanstack-router, tanstack-query, responsive-shell, drawer, sheet, url-state]

requires:
  - phase: 05-canvas-ui-shell-topology-navigation
    plan: "05-01"
    provides: GET /threads, query keys, shadcn drawer/sheet, Vite API proxy
provides:
  - URL-synced activeBranchId and threadId on /
  - Responsive AppShell with History · Canvas · Transcript landmarks
  - HistoryRail with TanStack Query and active branch highlight
affects:
  - 05-03-canvas-ui-shell-topology-navigation
  - 05-04-canvas-ui-shell-topology-navigation

tech-stack:
  added: []
  patterns:
    - "validateSearch zod schema for thread + branch on home route"
    - "useActiveBranch hook as single writer for navigation search params"
    - "useShellLayoutMode matchMedia for D-17–D-19 breakpoint matrix"

key-files:
  created:
    - frontend/src/features/canvas/app-shell.tsx
    - frontend/src/features/canvas/history-rail.tsx
    - frontend/src/features/canvas/hooks/use-active-branch.ts
    - frontend/src/features/canvas/hooks/use-shell-layout.ts
    - frontend/src/features/canvas/shell.test.tsx
    - frontend/src/features/canvas/hooks/use-active-branch.test.ts
  modified:
    - frontend/src/routes/index.tsx
    - frontend/src/lib/api-client.ts

key-decisions:
  - "activeBranchId and threadId live in URL search params (D-05)"
  - "Stale branch search param reset when not in loaded branch list (T-05-06)"
  - "403/404 on thread list clears invalid URL thread param (T-05-02)"

patterns-established:
  - "Navigation: Route.validateSearch + useActiveBranch for all shell surfaces"
  - "History: queryKeys.threads + branches(threadId) with nested branch rows"

requirements-completed: [CAN-01, CAN-02, CAN-07]

duration: 55min
completed: 2026-06-04
---

# Phase 5 Plan 02: Responsive Shell and History Rail Summary

**URL-synced thread/branch navigation with responsive three-region AppShell and Query-driven History rail**

## Performance

- **Duration:** ~55 min
- **Started:** 2026-06-04T14:30:00Z
- **Completed:** 2026-06-04T14:45:00Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- `/?thread={uuid}&branch={id}` is the single source of truth for navigation (D-05)
- Desktop three-column shell, mobile drawer + bottom sheet, tablet height rule per D-17–D-20
- History rail lists threads/branches from Phase 5 read APIs with teal active-row accent

## Task Commits

1. **Task 1: URL-synced active branch hook + route search validation** - `a5379eb` (feat)
2. **Task 2: Responsive AppShell with drawer, sheet, landmarks** - `ebe0e17` (feat)
3. **Task 3: History rail with TanStack Query + active row sync** - `9899855` (feat)

**Plan metadata:** pending docs commit

## Files Created/Modified

- `frontend/src/features/canvas/hooks/use-active-branch.ts` - Read/write thread and branch search params
- `frontend/src/lib/api-client.ts` - `listThreads`, `createThread`, `listThreadBranches`, `ApiClientError`
- `frontend/src/routes/index.tsx` - `validateSearch` + `AppShell` route component
- `frontend/src/features/canvas/app-shell.tsx` - Responsive grid, drawer, sheet, Esc handling
- `frontend/src/features/canvas/history-rail.tsx` - Thread/branch list, empty/error states, New thread CTA
- `frontend/src/features/canvas/hooks/use-shell-layout.ts` - Breakpoint mode resolver
- `frontend/src/features/canvas/shell.test.tsx` - Desktop landmark roles
- `frontend/src/features/canvas/hooks/use-active-branch.test.ts` - Search merge behavior

## Decisions Made

- URL search params chosen over context-only for `activeBranchId` (D-05 discretion)
- Invalid `branch` in URL cleared when absent from branches query (T-05-06)
- Canvas and Transcript regions remain placeholder slots until 05-03/04

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- Vitest plan flag `-x` is not supported in Vitest 4.1.5; ran tests without it
- Commit 1 does not include `app-shell.tsx` (landed in commit 2) — index imports `AppShell` only after commit 2 when bisecting

## User Setup Required

None.

## Known Stubs

| File | Reason |
|------|--------|
| `app-shell.tsx` `CanvasSlot` / `TranscriptSlot` | Placeholder copy until 05-03/04 wire BranchCanvas and TranscriptPanel |

## Next Phase Readiness

- 05-03 can mount BranchCanvas in the canvas slot using `useActiveBranch` and `queryKeys.branches`
- 05-04 can wire TranscriptPanel and composer into the transcript slot/sheet

## Self-Check: PASSED

- FOUND: frontend/src/features/canvas/app-shell.tsx
- FOUND: frontend/src/features/canvas/history-rail.tsx
- FOUND: frontend/src/features/canvas/hooks/use-active-branch.ts
- FOUND: frontend/src/features/canvas/shell.test.tsx
- FOUND: a5379eb
- FOUND: ebe0e17
- FOUND: 9899855

---
*Phase: 05-canvas-ui-shell-topology-navigation*
*Completed: 2026-06-04*
