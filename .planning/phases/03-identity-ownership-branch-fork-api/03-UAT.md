---
status: complete
phase: 03-identity-ownership-branch-fork-api
source: 03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md
started: 2026-05-30T12:00:00Z
updated: 2026-05-31T08:38:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Postgres up, alembic at head, API boots, GET /api/v1/me returns user_id JSON
result: pass

### 2. Dev Identity Header Resolution
expected: With API running, `GET /api/v1/me` with header `X-User-Id: 11111111-1111-4111-8111-111111111111` returns that exact UUID in `user_id`. Without header, returns default dev UUID from settings (or DEV_USER_ID from .env if set).
result: pass

### 3. Malformed Identity Header
expected: `GET /api/v1/me` with `X-User-Id: not-a-uuid` returns HTTP 422 with JSON body `{ "code": "VALIDATION_ERROR", "message": "...", "details": ... }` (uniform error envelope, not a 500).
result: pass

### 4. Create Thread (Empty Transcript)
expected: `POST /api/v1/threads` with valid `X-User-Id` returns 201 with thread + root branch IDs. Listing branches shows root branch with zero messages (empty transcript per BRAN-01).
result: pass

### 5. Cross-Owner Branch Access Denied
expected: Create a thread as user A. Call `GET /api/v1/threads/{thread_id}/branches` with user B's `X-User-Id`. Response is 403 with `code: FORBIDDEN` (not 404 hiding existence).
result: pass

### 6. Fork Assistant Message
expected: Seed or create a branch with an assistant message, then `POST /api/v1/branches/{branch_id}/fork` with `source_message_id`, `client_request_id`, and assistant role target. Returns 201 with new child `branch` including `parent_branch_id` and fork lineage fields.
result: pass

### 7. Fork User Message Rejected
expected: Attempt fork targeting a user-role message returns 422 with `code: FORK_TARGET_NOT_FORKABLE`.
result: pass

### 8. Fork Blocked During Stream
expected: `POST .../stream/start` on a branch, then fork that branch. Fork returns 409 with `code: STREAM_LOCK_ACTIVE` and `details` containing `branch_id`, `stream_started_at`, and a retry `hint`.
result: pass

### 9. Idempotent Fork Replay
expected: Repeat the same fork request (same `client_request_id`). Second response is HTTP 200 with top-level `existing: true` and the same child branch id (no duplicate child created).
result: pass

### 10. Frontend Dev Identity Header
expected: From `frontend/`, with `VITE_DEV_USER_ID` set in `.env`, `pnpm test -- src/lib/api-client.test.ts` passes (apiFetch attaches `X-User-Id` when configured, omits when unset).
result: pass

## Summary

total: 10
passed: 10
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none]
