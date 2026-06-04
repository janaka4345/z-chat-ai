---
phase: 05-canvas-ui-shell-topology-navigation
reviewed: 2026-06-04T22:30:00Z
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
  critical: 2
  warning: 7
  info: 2
  total: 11
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-06-04T22:30:00Z  
**Depth:** standard  
**Files Reviewed:** 32  
**Status:** issues_found

## Summary

Phase 05 delivers the canvas shell, topology navigation, read APIs, and merge-back UX. Authorization on thread/branch routes and owner-scoped merge-event reads are sound. Two backend correctness issues stand out: branch keyset pagination uses the wrong sort key for its cursor, and concurrent forks can allocate duplicate sibling `path` values because child indexing is not serialized. On the frontend, list endpoints are consumed without pagination (silent truncation past 50 items), and the SSE client/parser can drop or crash on malformed frames without surfacing stream `error` payloads from `done` events.

## Critical Issues

### CR-01: Branch list keyset cursor does not match sort order

**File:** `backend/app/persistence/graph_repository.py:475-525`  
**Issue:** `list_branches_keyset` orders by `(Branch.path, Branch.id)` ascending, but pagination anchors validate `after_created_at` against `anchor_row.created_at` and advance the cursor with `(path, id)` only when the timestamp matches. Clients passing the documented `after_created_at` + `after_id` pair (from `BranchResponse`) get wrong pages, spurious `"branch cursor anchor not found"` errors, or skipped/duplicate branches. Thread and message keyset helpers use the same tuple for order and cursor; branches do not.  
**Fix:** Align order and cursor on one tuple. Either order by `(created_at, id)` like other list endpoints, or change query params to `after_path` + `after_id` and validate `anchor_row.path` instead of `created_at`:

```python
# Option A: match threads/messages pattern
.order_by(Branch.created_at.asc(), Branch.id.asc())
# cursor: tuple_(Branch.created_at, Branch.id) > tuple_(after_created_at, after_id)

# Option B: keep path sort, fix API contract
# Query: after_path + after_id; validate anchor_row.path == after_path
```

Also update `backend/app/api/branches.py` query parameter names/docs if choosing option B.

### CR-02: Concurrent forks can create duplicate sibling paths

**File:** `backend/app/persistence/graph_repository.py:591-597`  
**Issue:** Child path suffix uses `count(children) + 1` without locking the parent row for the count (only `source_branch` is `SELECT … FOR UPDATE`). Two concurrent fork requests with different `client_request_id` values can both read the same count, insert the same `path` (e.g. `root.child2`), and both succeed—there is no `UniqueConstraint` on `(thread_id, path)`. That breaks ltree topology, collapse, and breadcrumbs.  
**Fix:** Derive the next child index under the same lock as the parent update, or enforce uniqueness:

```python
# Under the existing with_for_update on source_branch:
child_count_stmt = (
    select(func.count())
    .select_from(Branch)
    .where(Branch.parent_branch_id == source_branch_id)
)
# ... use child_count + 1

# Plus DB safety net:
# UniqueConstraint("thread_id", "path", name="uq_branches_thread_path")
```

## Warnings

### WR-01: UI loads at most 50 branches/messages/threads with no pagination

**File:** `frontend/src/lib/api-client.ts:142-164`  
**Issue:** `listThreads`, `listThreadBranches`, and `listBranchMessages` never pass keyset cursors. Backend caps `limit` at 100 (default 50). Threads with more than 50 branches or messages will show an incomplete map and transcript with no user-visible warning—orientation loss at scale (phase goal).  
**Fix:** Loop keyset pages until exhausted, or fetch until `len(page) < limit`, and surface a banner when truncated.

### WR-02: SSE parser throws on malformed `data:` JSON

**File:** `frontend/src/lib/api-client.ts:261-264`  
**Issue:** `readSseJson` calls `JSON.parse` without try/catch. A truncated or non-JSON SSE frame aborts the async generator and leaves `useMessageStream` to clear streaming state in `finally` without invalidating messages or showing an error.  
**Fix:**

```typescript
try {
  yield JSON.parse(line.slice(6)) as Record<string, unknown>
} catch {
  continue // or yield { type: 'error', ... } and handle in streamBranchMessage
}
```

### WR-03: Trailing SSE frame may be dropped when stream ends

**File:** `frontend/src/lib/api-client.ts:251-267`  
**Issue:** The parser only emits complete blocks split on `\n\n`. After `reader.read()` returns `done`, any remaining `buffer` (final partial event) is discarded.  
**Fix:** After the loop, if `buffer.trim()` contains a `data:` line, parse and yield it once.

### WR-04: Stream `done.error` is ignored in the client

**File:** `frontend/src/features/canvas/hooks/use-message-stream.ts:54-71`  
**Issue:** `SseDoneEvent` includes optional `error` (see `message_pipeline_service.py` on LLM failure), but `useMessageStream` only handles `warning`. Interrupted streams can finish with empty assistant text and no user feedback.  
**Fix:** On `event.type === 'done'`, if `event.error` is present, set an error/warning string and avoid treating the turn as successful (or refetch messages to show partial assistant row).

### WR-05: Optimistic stream lock check races before SSE starts

**File:** `backend/app/api/branches.py:179-213`  
**Issue:** `stream_branch_messages` reads `is_streaming` in one session, commits, then runs the pipeline in another. Two concurrent POSTs can both pass the pre-check; the second should fail in `start_stream` (`FOR UPDATE`), but that raises inside the generator after `200`/`text/event-stream` headers may already be sent—clients see a broken SSE body instead of `409 STREAM_LOCK_ACTIVE`.  
**Fix:** Acquire the stream lock in the same request before returning `StreamingResponse`, or map `stream_lock_active` to an HTTP error response before streaming starts.

### WR-06: `send()` errors are not surfaced in the composer

**File:** `frontend/src/features/canvas/composer.tsx:23-34`, `frontend/src/features/canvas/hooks/use-message-stream.ts:39-76`  
**Issue:** `Composer.submit` awaits `onSend` but `useMessageStream.send` has no `catch`; failures (network, 409, parse) propagate as unhandled promise rejections with no toast.  
**Fix:** Wrap `send` in try/catch, toast on `ApiClientError`, and reset `isStreaming` on failure paths inside `catch`.

### WR-07: Stale `is_streaming` on branch list can unlock fork/merge briefly

**File:** `frontend/src/features/canvas/app-shell.tsx:223-227`, `frontend/src/features/canvas/fork-button.tsx:78`  
**Issue:** `streamLocked` ORs local `stream.isStreaming` with `activeBranch?.is_streaming` from a branches query invalidated only after stream completes. Another tab or a prior crash can leave `is_streaming=true` on the server while the UI enables actions until refetch completes.  
**Fix:** Refetch branches on stream start/end, or poll branch header while `is_streaming` is true; treat 409 from fork/merge as authoritative (partially done in `ForkButton`).

## Info

### IN-01: Disabled merge poll uses query key `merge-events/0`

**File:** `frontend/src/features/canvas/hooks/use-merge-poll.ts:24-27`  
**Issue:** When `mergeEventId` is `null`, the query key is `['merge-events', 0]` with `enabled: false`. Low risk due to deduplication, but can confuse cache inspection.  
**Fix:** Use a sentinel key segment (`'idle'`) or `skipToken` from TanStack Query v5.

### IN-02: `MergeEventAdminItem` schema name on user-facing GET route

**File:** `backend/app/api/merge_events.py:18-33`  
**Issue:** Response model name suggests admin-only surface; route is correctly owner-scoped. Naming only—no security defect.  
**Fix:** Rename to `MergeEventResponse` in schemas for clarity.

---

_Reviewed: 2026-06-04T22:30:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
