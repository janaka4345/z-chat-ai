---
phase: 05-canvas-ui-shell-topology-navigation
reviewed: 2026-06-06T12:00:00Z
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
  critical: 1
  warning: 3
  info: 2
  total: 6
status: issues_found
---

# Phase 05: Code Review Report (Re-review)

**Reviewed:** 2026-06-06T12:00:00Z  
**Depth:** standard  
**Files Reviewed:** 32  
**Status:** issues_found

## Summary

Re-review confirms all 11 findings from the prior review (2 critical, 7 warning, 2 info) are addressed in the current code: branch keyset pagination aligns on `(created_at, id)`, fork sibling allocation is serialized with row locks plus `uq_branches_thread_path`, the API client paginates list endpoints, SSE parsing is hardened, stream lock is acquired before `StreamingResponse`, stream errors surface in the transcript, and merge poll uses an `'idle'` query key.

Six new issues remain. The most serious is a stream-lock leak when the SSE generator aborts without reaching `end_stream` — the lock is committed in a separate session before streaming begins, so client disconnect or uncaught pipeline errors can leave a branch permanently locked. Frontend issues include cross-branch streaming state bleed when navigating mid-stream and misleading DLQ merge copy.

## Prior Issues — Verification

| ID | Status | Evidence |
|----|--------|----------|
| CR-01 | Fixed | `list_branches_keyset` orders and cursors on `(created_at, id)` at `graph_repository.py:489-514` |
| CR-02 | Fixed | Sibling `FOR UPDATE` lock at `graph_repository.py:583-588`; `UniqueConstraint` on `(thread_id, path)` in `models/graph.py:54` |
| WR-01 | Fixed | `fetchAllKeysetPages` in `api-client.ts:160-186` |
| WR-02/03 | Fixed | `parseSseDataLines` try/catch + trailing buffer parse in `api-client.ts:286-334` |
| WR-04 | Fixed | `formatStreamError` + `streamError` state in `use-message-stream.ts:33-35,79-82,122-128` |
| WR-05 | Fixed | `start_stream` + commit before `StreamingResponse` at `branches.py:178-217` |
| WR-06 | Fixed | `send()` try/catch with toast in `use-message-stream.ts:97-108` |
| WR-07 | Fixed | Branch invalidation on stream start/end in `use-message-stream.ts:68-72,90-94,104-116` |
| IN-01 | Fixed | `queryKeys.mergeEvent(mergeEventId ?? 'idle')` in `use-merge-poll.ts:25` |
| IN-02 | Fixed | `MergeEventResponse` in `merge_events.py:18` |

## Critical Issues

### CR-01: Stream lock leaks when SSE generator aborts before `end_stream`

**File:** `backend/app/api/branches.py:178-215`, `backend/app/services/message_pipeline_service.py:33-98`  
**Issue:** `stream_branch_messages` commits `is_streaming=true` in session 1, then runs the pipeline in session 2. `end_stream` is only called at the normal end of `stream_message`. If the generator is cancelled (client disconnect), raises an uncaught `Exception`/`BaseException` (e.g. DB error during `create_message`), or the worker dies between sessions, session 2 rolls back but session 1's lock persists. Subsequent POSTs hit `stream_lock_active` in session 1; fork/merge are also blocked. There is no UI path to call `/stream/end`, so the branch can remain unusable until manual intervention.  
**Fix:** Guarantee lock release on all exit paths. Wrap pipeline execution in `try/finally`:

```python
# message_pipeline_service.py — stream_message
lock_acquired_externally = stream_lock_held
try:
    if not stream_lock_held:
        await self._stream_service.start_stream(session, branch_id)
        lock_acquired_externally = True
    # ... existing pipeline body ...
finally:
    if lock_acquired_externally:
        await self._stream_service.end_stream(session, branch_id)
```

Alternatively, keep the entire stream (lock + pipeline + unlock) in one DB session, or add a `finally` in `sse_generator` that opens a cleanup session and calls `end_stream` when the generator is closed or cancelled.

## Warnings

### WR-01: Navigating branches during an active stream corrupts transcript state

**File:** `frontend/src/features/canvas/hooks/use-message-stream.ts:37-120`  
**Issue:** `isStreaming` and `streamingText` are component-local state with no reset when `branchId` changes. If the user selects another branch while a stream is in flight, the old async iterator continues updating `streamingText`, which renders on the newly selected branch's transcript (`transcript-panel.tsx:171-188`). `isStreaming` stays true and disables the new branch's composer until the old stream finishes.  
**Fix:** Reset stream UI state when the branch changes and optionally abort the in-flight fetch:

```typescript
useEffect(() => {
  setIsStreaming(false)
  setStreamingText('')
  setStreamWarning(null)
  setStreamError(null)
}, [branchId])
```

Consider storing an `AbortController` ref per send and aborting on branch change/unmount.

### WR-02: DLQ merge banner tells users a retry is queued

**File:** `frontend/src/features/canvas/merge-dlq-banner.tsx:23-28`, `frontend/src/features/canvas/transcript-panel.tsx:76-77`  
**Issue:** `MergeDlqBanner` is shown when `pollData.status === 'dlq'`, but the copy reads "Merge queued for retry" and "We'll keep trying in the background." DLQ status means max attempts were exhausted and the worker stopped retrying — the opposite of what the banner states. Users may dismiss the banner believing the merge will complete automatically.  
**Fix:** Replace copy with terminal-failure language, e.g. "Merge could not be completed" and "Automatic retries have stopped. Use Try again to enqueue a new merge," matching the semantics of `mark_merge_retry_or_dlq` setting `status="dlq"`.

### WR-03: Branch list load failures are silently hidden

**File:** `frontend/src/features/canvas/history-rail.tsx:214-216`  
**Issue:** When the branches query for the active thread fails, `BranchList` returns `null` with no error message or retry affordance. The user sees the selected thread with no branch list and no explanation — orientation loss for the history rail.  
**Fix:** Mirror the threads error pattern (`history-rail.tsx:95-110`): show "Couldn't load branches" with a retry button when `branchesQuery.isError`.

## Info

### IN-01: `CULL_MARGIN_PX` is exported but unused

**File:** `frontend/src/features/canvas/constants.ts:2`  
**Issue:** Constant is defined for viewport culling but not referenced in `branch-canvas.tsx` or layout code. React Flow's `onlyRenderVisibleElements` uses library defaults.  
**Fix:** Wire into React Flow viewport/culling config when implementing custom culling, or remove until needed.

### IN-02: Unknown SSE event types are silently dropped

**File:** `frontend/src/lib/api-client.ts:242-260`, `frontend/src/features/canvas/hooks/use-message-stream.ts:75-96`  
**Issue:** `parseStreamEvent` returns `null` for unrecognized frames; the consumer skips them with no logging or user feedback. Future protocol additions could be ignored without diagnosis.  
**Fix:** Log dropped frames in development or surface a generic stream warning when unrecognized events arrive after streaming starts.

---

_Reviewed: 2026-06-06T12:00:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
