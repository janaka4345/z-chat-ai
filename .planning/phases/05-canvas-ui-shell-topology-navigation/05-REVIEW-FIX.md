---
phase: 05-canvas-ui-shell-topology-navigation
fixed_at: 2026-06-06T15:40:00Z
review_path: .planning/phases/05-canvas-ui-shell-topology-navigation/05-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fixed at:** 2026-06-06T15:40:00Z
**Source review:** `.planning/phases/05-canvas-ui-shell-topology-navigation/05-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

## Fixed Issues

### CR-01: Stream lock leaks when SSE generator aborts before `end_stream`

**Files modified:** `backend/app/api/branches.py`, `backend/app/services/message_pipeline_service.py`
**Commit:** `63c3221`
**Applied fix:** Wrapped `stream_message` in `try/finally` so `end_stream` runs whenever a lock was acquired (externally or internally). Added a dedicated cleanup session in `sse_generator`'s `finally` block so lock release persists even when the pipeline session rolls back or the generator is cancelled.

### WR-01: Navigating branches during an active stream corrupts transcript state

**Files modified:** `frontend/src/features/canvas/hooks/use-message-stream.ts`, `frontend/src/lib/api-client.ts`
**Commit:** `f804e6a`
**Applied fix:** Reset streaming UI state on `branchId` change and unmount. Added `AbortController` per send, aborting in-flight fetches on branch switch. Extended `streamBranchMessage` to accept an optional `AbortSignal`.

### WR-02: DLQ merge banner tells users a retry is queued

**Files modified:** `frontend/src/features/canvas/merge-dlq-banner.tsx`
**Commit:** `7c4788a`
**Applied fix:** Replaced misleading "queued for retry" copy with terminal-failure language: "Merge could not be completed" and "Automatic retries have stopped. Use Try again to enqueue a new merge."

### WR-03: Branch list load failures are silently hidden

**Files modified:** `frontend/src/features/canvas/history-rail.tsx`
**Commit:** `d390f80`
**Applied fix:** `BranchList` now shows "Couldn't load branches" with a Try again button when `branchesQuery.isError`, mirroring the threads error pattern.

## Skipped Issues

None — IN-01 and IN-02 were out of scope (`fix_scope: critical_warning`).

## Test Results

- **Backend:** `uv run pytest tests/test_api_stream_pipeline.py` — 6 passed
- **Frontend:** `pnpm test` in worktree failed during `pnpm install` (network timeout). Re-run from main repo after merge.

---

_Fixed: 2026-06-06T15:40:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
