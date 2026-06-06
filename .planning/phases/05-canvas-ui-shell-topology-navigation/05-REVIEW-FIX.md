---
phase: 05-canvas-ui-shell-topology-navigation
fixed_at: 2026-06-06T16:35:00Z
review_path: .planning/phases/05-canvas-ui-shell-topology-navigation/05-REVIEW.md
iteration: 2
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fixed at:** 2026-06-06T16:35:00Z
**Source review:** `.planning/phases/05-canvas-ui-shell-topology-navigation/05-REVIEW.md`
**Iteration:** 2

**Summary:**
- Findings in scope: 5
- Fixed: 5
- Skipped: 0

## Fixed Issues

### WR-04: Stale `is_streaming` cache after aborted stream

**Files modified:** `frontend/src/features/canvas/hooks/use-message-stream.ts`
**Commit:** 6122e19
**Applied fix:** Invalidate thread branches query when `branchId` changes so React Query refreshes `is_streaming` after mid-stream branch navigation aborts.

### WR-05: SSE cleanup `finally` swallows `end_stream` failures

**Files modified:** `backend/app/api/branches.py`
**Commit:** 3a0ef71
**Applied fix:** Log cleanup failures with `log.exception` and re-raise after rollback so stream lock release errors are not silently suppressed.

### IN-01: `CULL_MARGIN_PX` is exported but unused

**Files modified:** `frontend/src/features/canvas/constants.ts`
**Commit:** 727c74d
**Applied fix:** Removed unused `CULL_MARGIN_PX` constant until viewport culling is customized.

### IN-02: Unknown SSE event types are silently dropped

**Files modified:** `frontend/src/lib/api-client.ts`
**Commit:** 8e786e8
**Applied fix:** Log dropped unrecognized SSE frames in development via `console.warn` when `parseStreamEvent` returns null.

### IN-03: Unused `stream_lock_active` import

**Files modified:** `backend/app/api/branches.py`
**Commit:** b3a335a
**Applied fix:** Removed unused `stream_lock_active` import from the branches API module.

## Verification

- Backend: `uv run pytest tests/test_api_stream_pipeline.py` — 6 passed
- Frontend: `pnpm vitest run src/lib/api-client.stream.test.ts src/lib/api-client.test.ts` — 5 passed

---

_Fixed: 2026-06-06T16:35:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
