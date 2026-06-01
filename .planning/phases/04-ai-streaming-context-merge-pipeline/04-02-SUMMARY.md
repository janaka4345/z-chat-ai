---
phase: 04-ai-streaming-context-merge-pipeline
plan: "04-02"
subsystem: api
tags: [sse, fastapi, deepagents, langchain-openai, context-assembly, streaming]

requires:
  - phase: 04-ai-streaming-context-merge-pipeline
    provides: "04-01 schema, settings tunables, consume_sse/FakeLlmStream fixtures"
provides:
  - ContextService hybrid adaptive path-only ancestry assembly
  - MessagePipelineService persist-then-unlock stream orchestration
  - AgentRuntime deepagents + injectable stream/summarize for tests
  - POST /api/v1/branches/{branch_id}/messages SSE endpoint (D-01)
affects:
  - 04-03-merge-queue-worker
  - Phase 5 canvas UI streaming client

tech-stack:
  added: []
  patterns:
    - "Pydantic model_dump_json for SSE data frames (no manual string concat)"
    - "Dedicated DB session in StreamingResponse generator after authz pre-check"
    - "end_stream only after assistant Message flush (CTX-06)"

key-files:
  created:
    - backend/app/services/context_service.py
    - backend/app/services/agent_runtime.py
    - backend/app/services/message_pipeline_service.py
  modified:
    - backend/app/persistence/graph_repository.py
    - backend/app/schemas/branches.py
    - backend/app/api/branches.py
    - backend/tests/test_context_service.py
    - backend/tests/test_api_stream_pipeline.py

key-decisions:
  - "Repository mutations use _managed_transaction for nested-safe test sessions"
  - "Mid-stream LLM failures persist partial assistant content with metadata error before unlock"

patterns-established:
  - "set_agent_runtime / AgentRuntime(stream_fn=...) for deterministic SSE tests"
  - "Context prefix summarization with summarizer_fallback warning envelope (D-08)"

requirements-completed: [CTX-01, CTX-02, CTX-04, CTX-05, CTX-06]

duration: 45min
completed: 2026-06-01
---

# Phase 4 Plan 02: SSE Pipeline + Context Assembly Summary

**Unified POST /messages streams stubbed-LLM tokens over SSE with hybrid path-only context, summarizer fallback warnings, and persist-before-unlock ordering**

## Performance

- **Duration:** ~45 min
- **Tasks:** 3/3 complete
- **Files modified:** 8

## Accomplishments

- `ContextService` walks parent-chain ancestry only, summarizes oldest prefix over token threshold, and emits `summarizer_fallback` warning on summarizer failure
- `MessagePipelineService` acquires stream lock, persists user + assistant rows, and releases lock only after assistant flush (success or partial failure)
- `POST /api/v1/branches/{branch_id}/messages` returns `text/event-stream` with JSON token/done events; `/stream/start|end` unchanged as support routes

## Task Commits

1. **Task 1: ContextService** - `72ab02c` (feat)
2. **Task 2: AgentRuntime + MessagePipelineService** - `ce8698d` (feat)
3. **Task 3: Unified SSE route + tests** - `aa0e849` (feat)

## Files Created/Modified

- `backend/app/services/context_service.py` - Hybrid adaptive context assembly with fallback warning
- `backend/app/services/agent_runtime.py` - deepagents agent creation + ChatOpenAI streaming/summarize
- `backend/app/services/message_pipeline_service.py` - Stream lifecycle orchestration and SSE framing
- `backend/app/persistence/graph_repository.py` - Ancestry/message loaders, create_message, nested transactions
- `backend/app/api/branches.py` - POST /messages StreamingResponse route
- `backend/tests/test_context_service.py` - CTX-02/03/04 unit tests
- `backend/tests/test_api_stream_pipeline.py` - CTX-01/05/06 HTTP contract tests

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `_managed_transaction` for repository `begin()` calls**
- **Found during:** Task 1 tests (`seed_branch_chain` in active session)
- **Issue:** `session.begin()` conflicted when session already had an open transaction
- **Fix:** Switched `create_thread_with_root_branch`, `add_child_branch`, `record_merge_event` to `_managed_transaction`
- **Files modified:** `backend/app/persistence/graph_repository.py`
- **Commit:** `72ab02c`

None otherwise — plan executed as written.

## Self-Check: PASSED

- FOUND: backend/app/services/context_service.py
- FOUND: backend/app/services/agent_runtime.py
- FOUND: backend/app/services/message_pipeline_service.py
- FOUND: backend/app/api/branches.py (POST /messages)
- FOUND: commit 72ab02c
- FOUND: commit ce8698d
- FOUND: commit aa0e849
