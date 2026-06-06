---
phase: 05-canvas-ui-shell-topology-navigation
plan: "05-04"
subsystem: ui
tags: [sse, transcript, composer, fork, streamdown, tanstack-query, vitest]

requires:
  - phase: 05-canvas-ui-shell-topology-navigation
    plan: "05-03"
    provides: activeBranchId, BranchBreadcrumbs, AppShell landmarks
provides:
  - Transcript panel with GET messages + SSE streaming assistant bubble
  - Send-only composer with Enter/Shift+Enter keyboard contract
  - Fork affordance with stream lock strip, tooltip, and 409 toast
affects:
  - 05-05-canvas-ui-shell-topology-navigation

tech-stack:
  added: []
  patterns:
    - "streamBranchMessage async generator over readSseJson on POST messages"
    - "useMessageStream local isStreaming until done + invalidate messages/branches"
    - "Assistant content only via MessageResponse/Streamdown (no raw innerHTML)"

key-files:
  created:
    - frontend/src/features/canvas/hooks/use-message-stream.ts
    - frontend/src/features/canvas/transcript-panel.tsx
    - frontend/src/features/canvas/composer.tsx
    - frontend/src/features/canvas/stream-lock-strip.tsx
    - frontend/src/features/canvas/fork-button.tsx
    - frontend/src/features/canvas/composer.test.tsx
    - frontend/src/features/canvas/fork-affordance.test.tsx
  modified:
    - frontend/src/lib/api-client.ts
    - frontend/src/lib/api-client.stream.test.ts
    - frontend/src/features/canvas/app-shell.tsx

key-decisions:
  - "Breadcrumbs moved from canvas slot to TranscriptHeader (CAN-06)"
  - "ForkButton uses TooltipTrigger render prop to avoid nested buttons with MessageAction"

patterns-established:
  - "Stream lock: isStreaming OR branch.is_streaming disables composer and fork"
  - "Fork success invalidates branches and setActiveBranchId(child) without optimistic edge"

requirements-completed: [CAN-06, CAN-08, CAN-09]

duration: 45min
completed: 2026-06-04
---

# Phase 5 Plan 04: Transcript SSE, Composer, Fork Summary

**Transcript panel streams assistant replies over SSE with Streamdown rendering, send-only composer, and fork controls gated by stream lock plus 409 toast handling**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-06-04T20:25:00Z
- **Completed:** 2026-06-04T21:35:00Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- `streamBranchMessage` + `useMessageStream` wire POST SSE to TanStack Query invalidation on `done` (D-21, D-22)
- Transcript shows persisted user/assistant messages, in-flight streaming bubble, `aria-live="polite"`, and breadcrumbs in header (CAN-06, CAN-09, D-23)
- Send-only composer: Enter sends, Shift+Enter newline, teal Send CTA, no attach/emoji/avatar (CAN-08, D-24)
- Fork on assistant/system rows with spinner, stream-lock tooltip/strip, `STREAM_LOCK_ACTIVE` toast (D-09–D-12, D-06)

## Task Commits

1. **Task 1: SSE stream hook + transcript message list** - `479eeb0` (feat)
2. **Task 2: Send-only composer + keyboard + stream lock strip** - `e1501c0` (feat)
3. **Task 3: Fork affordance, 409 toast, post-fork navigation** - `42f648b` (feat)

## Files Created/Modified

- `frontend/src/lib/api-client.ts` - Messages list, SSE stream generator, fork POST
- `frontend/src/features/canvas/hooks/use-message-stream.ts` - Streaming state + send + invalidation
- `frontend/src/features/canvas/transcript-panel.tsx` - Message list, breadcrumbs header, live region
- `frontend/src/features/canvas/composer.tsx` - Send-only textarea + keyboard
- `frontend/src/features/canvas/stream-lock-strip.tsx` - "Response in progress" strip
- `frontend/src/features/canvas/fork-button.tsx` - Fork mutation, toast, navigation
- `frontend/src/features/canvas/app-shell.tsx` - Transcript slot wiring; canvas breadcrumbs removed

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fork control nested button in MessageAction tooltip**
- **Found during:** Task 3 tests
- **Issue:** `MessageAction` wrapped `Button` in a `TooltipTrigger` button, invalid HTML and failing tests
- **Fix:** `ForkButton` uses `TooltipTrigger render={forkButton}` with a single `Button`
- **Files modified:** `frontend/src/features/canvas/fork-button.tsx`

**2. [Rule 3 - Blocking] Vitest DOM cleanup between tests**
- **Found during:** Task 2 tests
- **Issue:** Multiple composer instances in document without `cleanup()`
- **Fix:** `afterEach(cleanup)` in composer and fork test files
- **Files modified:** `composer.test.tsx`, `fork-affordance.test.tsx`

### Plan task boundary note

- `fork-button.tsx` shipped in Task 1 commit because `transcript-panel.tsx` imports it for compile-time integration; Task 3 commit adds fork Vitest coverage only.

Otherwise plan executed as written.

## Verification

- `pnpm vitest run src/lib/api-client.stream.test.ts src/features/canvas/composer.test.tsx src/features/canvas/fork-affordance.test.tsx` — 9 passed
- `pnpm exec tsc --noEmit` — passed

## Self-Check: PASSED

- FOUND: frontend/src/features/canvas/transcript-panel.tsx
- FOUND: frontend/src/features/canvas/hooks/use-message-stream.ts
- FOUND: frontend/src/features/canvas/composer.tsx
- FOUND: frontend/src/features/canvas/fork-button.tsx
- FOUND: 479eeb0
- FOUND: e1501c0
- FOUND: 42f648b
