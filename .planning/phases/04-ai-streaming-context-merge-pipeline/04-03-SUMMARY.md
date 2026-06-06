---
phase: 04-ai-streaming-context-merge-pipeline
plan: "04-03"
subsystem: api
tags: [merge-queue, dlq, idempotency, fastapi, sqlalchemy, worker]

requires:
  - phase: 04-ai-streaming-context-merge-pipeline
    provides: "04-01 merge_events queue columns; 04-02 stream lock and graph repository patterns"
provides:
  - Idempotent POST /branches/{child_id}/merge enqueue API
  - DB-backed MergeQueueWorker with exponential backoff and DLQ
  - Append-only merge_block messages with D-10 metadata
  - Admin DLQ and pending merge visibility endpoints
affects:
  - Phase 5 canvas merge UX (MRG-04)
  - Operator runbooks (v2 replay tooling deferred)

tech-stack:
  added: []
  patterns:
    - "Canonical per-parent merge head: never skip earlier pending event when head not due"
    - "apply_merge_block idempotent guard via merge_event_id in metadata_json"
    - "Fork-style 201/200 idempotency for merge enqueue"

key-files:
  created:
    - backend/app/services/merge_service.py
    - backend/app/services/merge_worker.py
    - backend/app/api/admin.py
  modified:
    - backend/app/persistence/graph_repository.py
    - backend/app/schemas/branches.py
    - backend/app/api/branches.py
    - backend/app/api/router.py
    - backend/app/main.py
    - backend/app/errors/exceptions.py
    - backend/tests/test_merge_pipeline.py
    - backend/tests/test_merge_worker.py
    - backend/README.md

key-decisions:
  - "Enqueue only on POST merge; stream lock checked at worker apply time (D-15)"
  - "Worker processes one canonical head event per parent per tick (04-D-12, MRG-05)"
  - "DLQ at attempt_count >= MERGE_MAX_ATTEMPTS with admin read surface (D-16)"

patterns-established:
  - "merge_block kind with structured summary digest, not raw branch replay (D-09)"
  - "MergeQueueWorker.run_once(session) for deterministic pytest without background task"

requirements-completed: [MRG-01, MRG-02, MRG-03, MRG-05]

duration: 50min
completed: 2026-06-01
---

# Phase 4 Plan 03: Durable Merge-Back Pipeline Summary

**Idempotent merge enqueue, DB worker with retry/DLQ, append-only merge blocks in canonical `(created_at, merge_event_id)` order, and admin DLQ visibility**

## Performance

- **Duration:** ~50 min
- **Tasks:** 3/3 complete
- **Files modified:** 12

## Accomplishments

- `MergeService.request_merge` enqueues durable `merge_events` rows with fork-style idempotent replay (MRG-03).
- `MergeQueueWorker` applies `merge_block` messages with exponential backoff and DLQ escalation (MRG-02, D-15).
- Canonical ordering enforced: worker only applies the earliest pending merge per parent; later events wait (MRG-05, D-13/D-14).
- `GET /api/v1/admin/merge-queue/dlq` and `/pending` expose operator visibility (D-16).

## Task Commits

1. **Task 1: MergeService + repository enqueue/apply** - `2cf3e31` (feat)
2. **Task 2: MergeQueueWorker retry loop + lifespan** - `01f7f24` (feat)
3. **Task 3: Merge HTTP route, admin DLQ, docs** - `8807704` (feat)

## Files Created/Modified

- `backend/app/services/merge_service.py` - Enqueue-only merge API service
- `backend/app/services/merge_worker.py` - Poll/retry/DLQ worker with injectable apply for tests
- `backend/app/persistence/graph_repository.py` - enqueue, apply_merge_block, canonical head fetch, DLQ lists
- `backend/app/api/admin.py` - DLQ and pending admin routes
- `backend/app/api/branches.py` - `POST /branches/{id}/merge`
- `backend/tests/test_merge_pipeline.py` - MRG-01/03/05 + HTTP/authz/admin tests
- `backend/tests/test_merge_worker.py` - MRG-02 retry/DLQ/canonical worker tests

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Canonical head skipped when earlier merge not yet due**
- **Found during:** Task 2 worker tests / canonical ordering test
- **Issue:** `fetch_head_due_merge_for_parent` iterated all pending events and could apply a later merge while an earlier one had a future `next_retry_at`
- **Fix:** Return only the canonical list head when due; otherwise return `None` for that parent
- **Files modified:** `backend/app/persistence/graph_repository.py`
- **Commit:** `2cf3e31` (included in task 1 commit before worker landed)

## Self-Check: PASSED

- FOUND: backend/app/services/merge_service.py
- FOUND: backend/app/services/merge_worker.py
- FOUND: backend/app/api/admin.py
- FOUND: 2cf3e31, 01f7f24, 8807704
