---
phase: 04-ai-streaming-context-merge-pipeline
fixed_at: 2026-06-01T18:00:00Z
review_path: .planning/phases/04-ai-streaming-context-merge-pipeline/04-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 6
skipped: 1
status: partial
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-06-01T18:00:00Z  
**Source review:** `.planning/phases/04-ai-streaming-context-merge-pipeline/04-REVIEW.md`  
**Iteration:** 1

**Summary:**
- Findings in scope: 7 (2 critical, 5 warning; info excluded)
- Fixed: 6
- Skipped: 1

## Fixed Issues

### CR-01: Duplicate user turn in LLM prompt

**Files modified:** `backend/app/services/message_pipeline_service.py`  
**Applied fix:** Removed redundant `llm_messages.append` after `build_context`; user turn is persisted once and included in context assembly.

### CR-02: Stream lock race allows concurrent streams on one branch

**Files modified:** `backend/app/services/stream_service.py`, `backend/app/services/message_pipeline_service.py`  
**Applied fix:** `StreamService.start_stream` loads branch with `SELECT … FOR UPDATE`, rejects when `is_streaming`, then sets lock; pipeline relies on `start_stream` instead of a separate racy pre-check.

### WR-01: `MergeRequest.summary` is accepted but never used

**Files modified:** `backend/app/models/graph.py`, `backend/app/persistence/graph_repository.py`, `backend/app/services/merge_service.py`, `backend/alembic/versions/0004_merge_operator_summary.py`  
**Applied fix:** Added nullable `operator_summary` on `merge_events`, persisted at enqueue, applied in `apply_merge_block` when present.

### WR-02: `stream_lock_active` error text is fork-specific

**Files modified:** `backend/app/errors/exceptions.py`  
**Applied fix:** Generalized message and hint for merge/stream/fork callers.

### WR-04: SSE route may not return structured errors for `AppError`

**Files modified:** `backend/app/api/branches.py`  
**Applied fix:** Pre-flight stream-lock check before `StreamingResponse`; `AppError` re-raised from generator without swallowing as generic `Exception`.

### WR-05: Summarization skipped when `context_recent_turns` ≥ message count

**Files modified:** `backend/app/services/context_service.py`  
**Applied fix:** When over token threshold, cap recent turns to `len(messages) - 1` (minimum one prefix message when length > 1).

## Skipped Issues

### WR-03: Streaming path bypasses `deepagents` agent (D-17 drift)

**File:** `backend/app/services/agent_runtime.py`  
**Reason:** Requires product/architecture decision on v1 deepagents streaming vs direct `ChatOpenAI`; not a safe mechanical fix. Track as follow-up.

---

_Fixed: 2026-06-01T18:00:00Z_  
_Fixer: Claude (gsd-code-fixer)_  
_Iteration: 1_
