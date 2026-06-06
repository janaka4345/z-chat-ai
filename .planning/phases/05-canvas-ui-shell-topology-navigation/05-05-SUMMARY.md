---
phase: 05-canvas-ui-shell-topology-navigation
plan: "05-05"
subsystem: ui
tags: [react, tanstack-query, merge, mrg-04, sonner]

requires:
  - phase: 05-canvas-ui-shell-topology-navigation
    provides: "Read API merge-events GET, transcript shell, branch navigation"
provides:
  - "Merge-back UX with 2s poll, success toast, failure countdown, merge_block renderer, DLQ banner"
affects: [phase-6-golden-path, verify-work-uat]

tech-stack:
  added: []
  patterns:
    - "useMergePoll refetchInterval stops on succeeded|dlq; invalidates parent messages once"
    - "Client crypto.randomUUID idempotency_key on every merge POST"
    - "Merge UX state cleared on active branch change"

key-files:
  created:
    - frontend/src/features/canvas/hooks/use-merge-poll.ts
    - frontend/src/features/canvas/hooks/use-merge-back.ts
    - frontend/src/features/canvas/merge-block.tsx
    - frontend/src/features/canvas/merge-dlq-banner.tsx
    - frontend/src/features/canvas/merge-failure-inline.tsx
    - frontend/src/features/canvas/merge-progress.tsx
    - frontend/src/features/canvas/merge-back-control.tsx
    - frontend/src/features/canvas/use-merge-poll.test.ts
    - frontend/src/features/canvas/merge-block.test.tsx
  modified:
    - frontend/src/lib/api-client.ts
    - frontend/src/features/canvas/transcript-panel.tsx
    - frontend/src/features/canvas/app-shell.tsx
    - frontend/src/features/canvas/constants.ts
    - frontend/src/features/canvas/branch-node.tsx
    - frontend/src/features/canvas/history-rail.tsx

key-decisions:
  - "Merge poll and toast live in transcript panel; parent messages invalidated on succeeded"
  - "Navigate to parent branch on merge success so learner sees merge_block immediately"
  - "DLQ Try again issues fresh idempotency key; worker retry shows countdown without Try again"

patterns-established:
  - "mergePollRefetchInterval exported for testable 2000ms pending poll contract"
  - "MergeBlockMessage uses border-l-4 amber + Streamdown for assistant merge content"

requirements-completed: [MRG-04]

metrics:
  duration: 25min
  completed: 2026-06-04
---

# Phase 5 Plan 5: Merge-Back UX Summary

**Merge-back loop shipped: 2s poll, idempotent POST, amber merge_block, DLQ banner, and Pass 2 failure/success copy wired into the transcript header.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-04T20:35:00Z
- **Completed:** 2026-06-04T21:00:00Z
- **Tasks:** 3/3
- **Files modified:** 14

## Accomplishments

- Transcript header **Merge back** when `parent_branch_id` is set (D-13); button disabled while streaming or poll pending (T-05-05).
- `useMergePoll` polls `GET /api/v1/merge-events/{id}` every **2000ms** until `succeeded` or `dlq` (D-14); invalidates `queryKeys.messages(parent)` on success (D-15).
- Success toast once per transition; optional navigation to parent branch to surface `merge_block`.
- Inline **Merge didn't complete** + **Retrying in Ns…** when `pending` with `last_error` and `next_retry_at` (D-16).
- Session-dismissible **Merge queued for retry** banner with UI-SPEC verbatim copy (D-16, MRG-04).
- `MergeBlockMessage` renders `kind: merge_block` with `border-l-4 border-[#CA8A04]` and mono metadata line.

## Task Commits

1. **Task 1: Merge back mutation + inline progress + poll hook** - `392c8f2` (feat)
2. **Task 2: Success/failure states, merge_block renderer, DLQ banner** - `0f2a0cd` (feat)
3. **Task 3: Phase integration verify + query invalidation sweep** - `deb1335` (feat)

## Files Created/Modified

- `frontend/src/features/canvas/hooks/use-merge-poll.ts` - Poll hook + `mergePollRefetchInterval`
- `frontend/src/lib/api-client.ts` - `mergeBranch`, `getMergeEvent`, types
- `frontend/src/features/canvas/transcript-panel.tsx` - Wires merge UX into message list + header
- `frontend/src/features/canvas/merge-block.tsx` - Dedicated merge_block renderer
- `frontend/src/features/canvas/merge-dlq-banner.tsx` - DLQ persistent banner

## Query invalidation (D-21) — for Phase 6 golden-path

| Event | Invalidated keys |
|-------|------------------|
| Fork success | `queryKeys.branches(threadId)` |
| Stream `done` | `queryKeys.messages(branchId)`, `queryKeys.branches(threadId)` |
| Merge `succeeded` | `queryKeys.messages(parentBranchId)` |
| Thread create | `queryKeys.threads` |

Merge poll state (`mergeEventId`) clears on active `branchId` change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Vitest `-x` flag unsupported in vitest 4.1.5**
- **Found during:** Task 1 verify
- **Issue:** Plan automated command used `-x` (unknown option)
- **Fix:** Ran `pnpm vitest run <paths>` without `-x`
- **Files modified:** none (execution only)

**2. [Rule 2 - Missing] Clear merge poll on branch navigation**
- **Found during:** Task 3 invalidation audit
- **Issue:** Stale `mergeEventId` could poll after switching branches
- **Fix:** `useEffect` resets merge state when `branchId` changes
- **Files modified:** `transcript-panel.tsx`
- **Commit:** `deb1335`

**3. [Rule 2 - Missing] Thread list invalidation on create**
- **Found during:** Task 3 audit
- **Issue:** `refetch()` only; aligned with D-21 invalidate pattern
- **Fix:** `invalidateQueries({ queryKey: queryKeys.threads })` on create success
- **Files modified:** `history-rail.tsx`
- **Commit:** `deb1335`

## Self-Check: PASSED

- FOUND: `frontend/src/features/canvas/hooks/use-merge-poll.ts`
- FOUND: `frontend/src/features/canvas/merge-block.tsx`
- FOUND: `frontend/src/features/canvas/merge-dlq-banner.tsx`
- FOUND: `frontend/src/features/canvas/use-merge-poll.test.ts`
- FOUND: `frontend/src/features/canvas/merge-block.test.tsx`
- FOUND: commit `392c8f2`
- FOUND: commit `0f2a0cd`
- FOUND: commit `deb1335`
