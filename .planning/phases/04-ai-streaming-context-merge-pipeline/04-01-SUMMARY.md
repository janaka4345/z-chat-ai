---
phase: 04-ai-streaming-context-merge-pipeline
plan: "04-01"
subsystem: database
tags: [alembic, postgres, pytest, sse, merge-queue, context-settings]

requires:
  - phase: 03-identity-ownership-branch-fork-api
    provides: messages table, fork_events, stream lock columns, integration test harness
provides:
  - Alembic 0003 merge queue + message metadata DDL
  - Context budget and merge worker Settings tunables (CTX-03)
  - consume_sse, FakeLlmStream, seed_branch_chain test helpers
  - Wave 0 stub test modules for 04-02 and 04-03
affects:
  - 04-02-ai-streaming-context
  - 04-03-merge-queue-worker

tech-stack:
  added: []
  patterns:
    - "Alembic revision IDs must fit alembic_version.version_num varchar(32)"
    - "Wave 0 pytest.mark.skip scaffolds named per 04-VALIDATION.md"

key-files:
  created:
    - backend/alembic/versions/0003_merge_queue_message_metadata.py
    - backend/tests/test_api_stream_pipeline.py
    - backend/tests/test_context_service.py
    - backend/tests/test_merge_pipeline.py
    - backend/tests/test_merge_worker.py
  modified:
    - backend/app/models/graph.py
    - backend/app/settings.py
    - backend/.env.example
    - backend/tests/conftest.py

key-decisions:
  - "Shortened Alembic revision to 0003_merge_queue_metadata (25 chars) because 0003_merge_queue_message_metadata exceeds varchar(32) limit"

patterns-established:
  - "FakeLlmStream.stream_tokens records last_messages for prompt assertion in 04-02"
  - "seed_branch_chain builds linear parent→child branches with one message each"

requirements-completed: [CTX-03]

duration: 15min
completed: 2026-06-01
---

# Phase 4 Plan 01: Schema + Wave 0 Fixtures Summary

**Merge queue DDL, message metadata columns, env-driven context thresholds, and pytest SSE/LLM fixtures unblock streaming and merge pipeline plans**

## Performance

- **Duration:** ~15 min (continuation from Task 1)
- **Tasks:** 3/3 complete (Task 1 pre-committed)
- **Files modified:** 9

## Accomplishments

- Extended `MergeEvent` with queue state machine columns and worker polling index
- Extended `Message` with `kind` and `metadata_json` for warnings and merge blocks
- Added CTX-03 context budget and merge worker tunables to `Settings`
- Applied migration `0003_merge_queue_metadata` to local Postgres
- Created four Wave 0 stub test modules (12 skipped tests) per validation map

## Task Commits

1. **Task 1: Merge queue + message metadata models** - `1a585e3` (feat)
2. **Task 2: Alembic 0003 + conftest fixtures** - `5d7a712` (feat)
3. **Task 3: Schema push + Wave 0 scaffolds** - `53d5dfc` (feat)

**Plan metadata:** pending final docs commit

## Files Created/Modified

- `backend/alembic/versions/0003_merge_queue_message_metadata.py` - Queue columns on merge_events; kind/metadata_json on messages
- `backend/tests/conftest.py` - `consume_sse`, `FakeLlmStream`, `seed_branch_chain`
- `backend/tests/test_api_stream_pipeline.py` - 5 skipped CTX stubs
- `backend/tests/test_context_service.py` - 2 skipped CTX stubs
- `backend/tests/test_merge_pipeline.py` - 3 skipped MRG stubs
- `backend/tests/test_merge_worker.py` - 2 skipped MRG stubs

## Decisions Made

- Shortened Alembic revision ID to `0003_merge_queue_metadata` — the planned `0003_merge_queue_message_metadata` (33 chars) fails against `alembic_version.version_num varchar(32)`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Shortened Alembic revision ID to fit varchar(32)**
- **Found during:** Task 3 (alembic upgrade head)
- **Issue:** `0003_merge_queue_message_metadata` is 33 characters; Postgres rejects version update
- **Fix:** Changed revision to `0003_merge_queue_metadata` (25 chars); filename unchanged
- **Files modified:** `backend/alembic/versions/0003_merge_queue_message_metadata.py`
- **Verification:** `uv run alembic upgrade head` exits 0; current revision `0003_merge_queue_metadata`
- **Committed in:** `53d5dfc`

---

**Total deviations:** 1 auto-fixed (Rule 1)
**Impact on plan:** Required for migration to apply; no scope change

## Issues Encountered

None beyond the revision length bug (auto-fixed).

## User Setup Required

None — uses existing local Postgres from docker-compose.

## Next Phase Readiness

- DB at head revision `0003_merge_queue_metadata`
- Wave 0 fixtures and stub modules ready for 04-02 (ContextService, SSE pipeline) and 04-03 (merge worker)
- Run `uv run alembic upgrade head` on any fresh environment before 04-02

## Self-Check: PASSED

- FOUND: backend/alembic/versions/0003_merge_queue_message_metadata.py
- FOUND: backend/tests/test_api_stream_pipeline.py
- FOUND: backend/tests/test_context_service.py
- FOUND: backend/tests/test_merge_pipeline.py
- FOUND: backend/tests/test_merge_worker.py
- FOUND: commit 1a585e3
- FOUND: commit 5d7a712
- FOUND: commit 53d5dfc

---
*Phase: 04-ai-streaming-context-merge-pipeline*
*Completed: 2026-06-01*
