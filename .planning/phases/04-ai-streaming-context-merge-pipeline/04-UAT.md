---
status: complete
phase: 04-ai-streaming-context-merge-pipeline
source: 04-01-SUMMARY.md, 04-02-SUMMARY.md, 04-03-SUMMARY.md
started: 2026-06-01T14:00:00Z
updated: 2026-06-02T12:15:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Postgres up, migration at head (`0003_merge_queue_metadata`), API boots, `/healthz` returns ok JSON
result: pass

### 2. SSE Message Stream (curl)
expected: With API running and a valid owned branch id, `POST /api/v1/branches/{branch_id}/messages` with `X-User-Id` and JSON body `{"content":"hello"}` returns `text/event-stream`. Response includes at least one `event: token` (or token delta JSON) and a final `event: done` frame before the connection closes.
result: pass

### 3. Assistant Message Persisted After Stream
expected: After test 2 completes, listing messages on that branch (or inspecting DB) shows a persisted assistant message matching streamed content. Branch `is_streaming` is false.
result: pass

### 4. Fork Blocked During Active Stream
expected: Start a stream (e.g. slow/long message or call `stream/start` if still exposed), then `POST .../fork` on that branch. Response is **409** with `code: STREAM_LOCK_ACTIVE` and `details` including `branch_id` and a retry `hint`.
result: pass

### 5. Fork Allowed After Stream Completes
expected: After the stream from test 2–3 finishes and lock clears, fork an assistant message on that branch. Returns **201** with new child branch (or **200** with `existing: true` on replay).
result: pass

### 6. Merge Enqueue and Idempotent Replay
expected: On a child branch with a parent, `POST /api/v1/branches/{child_id}/merge` with stable `idempotency_key` returns **201** first time. Second identical request returns **200** with `existing: true` and does not create duplicate merge blocks.
result: pass

### 7. Merge Block on Parent Transcript
expected: After merge enqueue and worker processing (may take a few seconds with API running), the parent branch transcript includes a message with `kind: merge_block` and metadata (`source_branch_id`, `merge_event_id`, etc.) — visible via message list API or DB inspection.
result: pass

### 8. Admin Merge Queue Visibility
expected: `GET /api/v1/admin/merge-queue/pending` and `GET /api/v1/admin/merge-queue/dlq` with `X-User-Id` return **200** JSON arrays (may be empty). After forcing a DLQ scenario (optional), DLQ endpoint lists the failed event.
result: pass

### 9. Phase 4 Contract Test Suite
expected: From `backend/`, `uv run pytest tests/test_api_stream_pipeline.py tests/test_context_service.py tests/test_merge_pipeline.py tests/test_merge_worker.py -q` reports all tests passed (20 tests).
result: pass

## Summary

total: 9
passed: 9
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none]
