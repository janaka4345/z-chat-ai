---
phase: 04-ai-streaming-context-merge-pipeline
reviewed: 2026-06-01T12:00:00Z
depth: standard
files_reviewed: 16
files_reviewed_list:
  - backend/alembic/versions/0003_merge_queue_message_metadata.py
  - backend/app/api/admin.py
  - backend/app/api/branches.py
  - backend/app/api/router.py
  - backend/app/errors/exceptions.py
  - backend/app/main.py
  - backend/app/models/graph.py
  - backend/app/persistence/graph_repository.py
  - backend/app/schemas/branches.py
  - backend/app/services/agent_runtime.py
  - backend/app/services/context_service.py
  - backend/app/services/merge_service.py
  - backend/app/services/merge_worker.py
  - backend/app/services/message_pipeline_service.py
  - backend/app/services/stream_service.py
  - backend/app/settings.py
findings:
  critical: 2
  warning: 5
  info: 2
  total: 9
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-06-01T12:00:00Z  
**Depth:** standard  
**Files Reviewed:** 16  
**Status:** issues_found

## Summary

Phase 04 delivers the SSE message pipeline, hybrid context assembly, merge enqueue/worker/DLQ, and supporting schema/settings. The merge queue canonical ordering and idempotent apply paths are thoughtfully implemented, and persist-before-unlock ordering for assistant rows is correct.

Two **critical** correctness issues stand out in the streaming path: the current user turn is sent to the LLM twice, and the stream lock can be bypassed under concurrent requests because locking does not use the same pessimistic pattern as fork. Several warnings cover discarded merge summaries, misleading stream-lock copy, and SSE error surfacing.

## Critical Issues

### CR-01: Duplicate user turn in LLM prompt

**File:** `backend/app/services/message_pipeline_service.py:54-67`  
**Issue:** The pipeline persists the user message, loads it again via `build_context`, then appends the same `user_content` a second time. Every chat request sends two identical user messages to the model, inflating token usage and skewing model behavior.  
**Fix:**

```python
        context_result = await self._context_service.build_context(
            session,
            branch_id,
        )
        warning = context_result.warning
        llm_messages = list(context_result.messages)
        # User turn already persisted above and included in build_context — do not append again.
```

Remove the `llm_messages.append({"role": "user", "content": user_content})` line.

---

### CR-02: Stream lock race allows concurrent streams on one branch

**File:** `backend/app/services/message_pipeline_service.py:41-52`, `backend/app/services/stream_service.py:14-21`  
**Issue:** `stream_message` checks `branch.is_streaming` with a plain `session.get`, then calls `start_stream`, which unconditionally sets `is_streaming = True` without `SELECT … FOR UPDATE` or a conflict check. Two concurrent `POST /messages` requests (or `/stream/start` plus `/messages`) can both pass the pre-check and stream in parallel, violating the CEO fork-lock / CTX-06 contract. Fork correctly uses `with_for_update()` in `fork_from_message`; streaming does not.  
**Fix:** Mirror fork locking — load the branch with `with_for_update()` inside `_managed_transaction`, reject if `is_streaming`, then set the lock; or move the check into `StreamService.start_stream` and raise `stream_lock_active` when already locked.

```python
        async with _managed_transaction(session):
            stmt = select(Branch).where(Branch.id == branch_id).with_for_update()
            branch = (await session.execute(stmt)).scalar_one_or_none()
            if branch is None:
                raise ValueError("branch not found")
            if branch.is_streaming:
                raise stream_lock_active(branch)
            branch.is_streaming = True
            branch.stream_started_at = datetime.now(UTC)
```

## Warnings

### WR-01: `MergeRequest.summary` is accepted but never used

**File:** `backend/app/services/merge_service.py:26-27`, `backend/app/persistence/graph_repository.py:218-277`  
**Issue:** The API schema documents an optional operator summary, and `merge_branch` passes `body.summary`, but `MergeService` deletes it and the worker always builds a digest from source-branch messages. Clients cannot supply the documented summary.  
**Fix:** Persist `summary` on `MergeEvent` (new nullable column) or pass it through `enqueue_merge_event` into `apply_merge_block(..., summary_override=summary)`.

---

### WR-02: `stream_lock_active` error text is fork-specific

**File:** `backend/app/errors/exceptions.py:39-54`  
**Issue:** Message says "Cannot fork while stream is active" and hint says "Wait for the stream to complete before forking", but the same exception is raised for merge apply (`graph_repository.py:248`) and message streaming (`message_pipeline_service.py:45`). Merge/stream clients get misleading 409 payloads.  
**Fix:** Generalize copy, e.g. `"Cannot modify branch while stream is active"` and hint `"Wait for the active stream to finish"`.

---

### WR-03: Streaming path bypasses `deepagents` agent (D-17 drift)

**File:** `backend/app/services/agent_runtime.py:42-80`  
**Issue:** `get_agent_runtime()` calls `create_deep_agent`, but `stream_completion` uses `ChatOpenAI.astream` directly when no test `stream_fn` is injected. The locked v1 requirement routes OpenAI through deepagents; swapping providers later may miss the agent wrapper for the main chat path.  
**Fix:** Stream via the created deep agent (or document an explicit v1 exception and track follow-up). At minimum, avoid creating an unused agent on every request if ChatOpenAI remains the path.

---

### WR-04: SSE route may not return structured errors for `AppError`

**File:** `backend/app/api/branches.py:155-167`, `backend/app/services/message_pipeline_service.py:44-45`  
**Issue:** `stream_lock_active` and other `AppError` types raised inside `sse_generator` are caught by `except Exception`, rolled back, and re-raised. Depending on FastAPI/Starlette behavior for `StreamingResponse`, clients may see a broken stream or generic 500 instead of a 409 JSON envelope.  
**Fix:** Run pre-flight checks (lock, ownership) in the route before returning `StreamingResponse`, or catch `AppError` in the generator and emit a terminal SSE `done` frame with `error` before closing.

---

### WR-05: Summarization skipped when `context_recent_turns` ≥ message count

**File:** `backend/app/services/context_service.py:63-65`  
**Issue:** When over token threshold but `recent_count >= len(raw_messages)`, the service returns the full transcript without summarizing, so large histories can exceed the configured budget if `CONTEXT_RECENT_TURNS` is set high.  
**Fix:** When over threshold, always summarize or truncate the prefix; treat `recent_count >= len` as `recent_count = len - 1` minimum one prefix message, or cap recent turns to `len(raw_messages) - 1`.

## Info

### IN-01: `merge_block_exists_for_event` scans all merge blocks on a branch

**File:** `backend/app/persistence/graph_repository.py:207-216`  
**Issue:** Idempotency check loads every `merge_block` message for the parent branch and scans metadata in Python. Correct for v1 volumes; consider a JSONB/metadata index or `WHERE metadata_json->>'merge_event_id' = :id` query if branch transcripts grow large.  
**Fix:** Optional SQL filter on `metadata_json` when scale matters (out of v1 performance scope).

---

### IN-02: Module-global `set_agent_runtime` override

**File:** `backend/app/services/agent_runtime.py:11-24`  
**Issue:** Test injection mutates process-global runtime state. Safe under pytest serial runs; risky if tests ever run in parallel in one process.  
**Fix:** Prefer FastAPI dependency injection or `app.state` for test doubles.

---

_Reviewed: 2026-06-01T12:00:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
