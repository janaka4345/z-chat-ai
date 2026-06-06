---
phase: 05-canvas-ui-shell-topology-navigation
reviewed: 2026-06-06T16:30:00Z
depth: standard
files_reviewed: 32
files_reviewed_list:
  - backend/app/api/deps.py
  - backend/app/api/threads.py
  - backend/app/api/branches.py
  - backend/app/api/merge_events.py
  - backend/app/persistence/graph_repository.py
  - frontend/src/lib/api-client.ts
  - frontend/src/lib/query-keys.ts
  - frontend/src/features/canvas/app-shell.tsx
  - frontend/src/features/canvas/branch-breadcrumbs.tsx
  - frontend/src/features/canvas/branch-canvas.tsx
  - frontend/src/features/canvas/branch-node.tsx
  - frontend/src/features/canvas/canvas-minimap.tsx
  - frontend/src/features/canvas/composer.tsx
  - frontend/src/features/canvas/constants.ts
  - frontend/src/features/canvas/fork-button.tsx
  - frontend/src/features/canvas/history-rail.tsx
  - frontend/src/features/canvas/merge-back-control.tsx
  - frontend/src/features/canvas/merge-block.tsx
  - frontend/src/features/canvas/merge-dlq-banner.tsx
  - frontend/src/features/canvas/merge-failure-inline.tsx
  - frontend/src/features/canvas/merge-progress.tsx
  - frontend/src/features/canvas/stream-lock-strip.tsx
  - frontend/src/features/canvas/transcript-panel.tsx
  - frontend/src/features/canvas/hooks/use-active-branch.ts
  - frontend/src/features/canvas/hooks/use-branch-graph.ts
  - frontend/src/features/canvas/hooks/use-merge-back.ts
  - frontend/src/features/canvas/hooks/use-merge-poll.ts
  - frontend/src/features/canvas/hooks/use-message-stream.ts
  - frontend/src/features/canvas/hooks/use-shell-layout.ts
  - frontend/src/features/canvas/lib/branch-path.ts
  - frontend/src/features/canvas/lib/depth-collapse.ts
  - frontend/src/features/canvas/lib/graph-layout.ts
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
status: issues_found
---

# Phase 05: Code Review Report (Post-fix)

**Reviewed:** 2026-06-06T16:30:00Z  
**Depth:** standard  
**Files Reviewed:** 32  
**Status:** issues_found

## Summary

Post-fix re-review of all 32 Phase 05 source files confirms the four targeted findings from iteration 1 are resolved: stream locks release on all generator exit paths, branch navigation aborts in-flight streams, DLQ banner copy matches terminal-failure semantics, and branch-list errors surface with retry. Backend stream tests (`test_lock_released_after_persist`, `test_mid_stream_failure_persists_partial`) corroborate lock ordering on happy and error paths.

Two new warnings remain around client-side cache coherence after aborted streams and silent cleanup failures. Three informational items are unchanged carry-forwards (unused constant/import, dropped SSE frames).

## Prior Fix Verification

| ID | Verdict | Evidence |
|----|---------|----------|
| CR-01 (stream lock leak) | **Fixed** | `message_pipeline_service.py:100-102` `try/finally` calls `end_stream` whenever `lock_needs_release`; `branches.py:217-224` dedicated cleanup session in `sse_generator` `finally` persists release even on rollback/cancel |
| WR-01 (branch nav during stream) | **Fixed** | `use-message-stream.ts:48-55` resets UI on `branchId` change; `79-81` per-send `AbortController`; `api-client.ts:267-274` passes `signal` to fetch |
| WR-02 (DLQ banner copy) | **Fixed** | `merge-dlq-banner.tsx:24-28` — "Merge could not be completed" / "Automatic retries have stopped…" |
| WR-03 (branch list errors) | **Fixed** | `history-rail.tsx:214-228` — `BranchList` renders error + Try again on `branchesQuery.isError` |

## Narrative Findings (AI reviewer)

## Warnings

### WR-04: Stale `is_streaming` cache after aborted stream

**File:** `frontend/src/features/canvas/hooks/use-message-stream.ts:48-55,134-146`, `frontend/src/features/canvas/app-shell.tsx:226-227`  
**Issue:** When the user switches branches mid-stream, the `branchId` effect aborts the fetch and clears local `isStreaming`, but the aborted `send()` `finally` path skips branch-list invalidation (`if (!abortController.signal.aborted)` guard at lines 138-146). React Query can retain `is_streaming: true` for the abandoned branch. Returning to that branch makes `streamLocked` true via `activeBranch?.is_streaming` even though the server lock was released, disabling the composer and fork affordances until a manual refetch.  
**Fix:** Invalidate the thread branches query when `branchId` changes (or always invalidate in `finally`, even on abort):

```typescript
useEffect(() => {
  abortControllerRef.current?.abort()
  abortControllerRef.current = null
  setIsStreaming(false)
  setStreamingText('')
  setStreamWarning(null)
  setStreamError(null)
  if (threadId !== undefined) {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.branches(threadId),
    })
  }
}, [branchId, threadId, queryClient])
```

### WR-05: SSE cleanup `finally` swallows `end_stream` failures

**File:** `backend/app/api/branches.py:217-224`  
**Issue:** The outer `sse_generator` `finally` catches all `Exception`, rolls back, and does not re-raise or log. If `cleanup_service.end_stream` fails (transient DB error, branch deleted mid-stream), the exception is suppressed. Combined with a rolled-back pipeline session, the branch can remain `is_streaming=true` with no client-visible error — recreating the lock-leak class CR-01 guarded against on the primary path.  
**Fix:** Log and re-raise after rollback, or retry cleanup once before surfacing a terminal SSE error frame:

```python
        finally:
            async with factory() as cleanup_session:
                cleanup_service = StreamService()
                try:
                    await cleanup_service.end_stream(cleanup_session, branch_id)
                    await cleanup_session.commit()
                except Exception:
                    await cleanup_session.rollback()
                    raise
```

## Info

### IN-01: `CULL_MARGIN_PX` is exported but unused

**File:** `frontend/src/features/canvas/constants.ts:2`  
**Issue:** Constant is defined for viewport culling but not referenced in canvas layout code. React Flow `onlyRenderVisibleElements` uses library defaults.  
**Fix:** Wire into viewport culling config when customizing, or remove until needed.

### IN-02: Unknown SSE event types are silently dropped

**File:** `frontend/src/lib/api-client.ts:242-260`, `frontend/src/features/canvas/hooks/use-message-stream.ts:95-117`  
**Issue:** `parseStreamEvent` returns `null` for unrecognized frames; consumers skip them with no dev signal. Future protocol additions could be ignored without diagnosis.  
**Fix:** Log dropped frames in development or surface a generic stream warning when unrecognized events arrive mid-stream.

### IN-03: Unused `stream_lock_active` import

**File:** `backend/app/api/branches.py:14`  
**Issue:** `stream_lock_active` is imported but never referenced in the module.  
**Fix:** Remove the unused import.

---

_Reviewed: 2026-06-06T16:30:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
