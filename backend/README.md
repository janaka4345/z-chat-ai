# Backend (z-chat-ai)

## Prerequisites

- [uv](https://docs.astral.sh/uv/) package manager
- Python **3.13** (see `requires-python` in `pyproject.toml`)

## Install

From this directory:

```bash
uv sync --group dev
```

## Environment

Copy `backend/.env.example` to `backend/.env` and fill values. Start Postgres from the repo root with `docker compose up -d postgres` before running the API locally.

## Run API

```bash
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Run tests

```bash
uv run pytest
```

Golden-path integration suite (Postgres required):

```bash
uv run pytest tests/test_golden_path.py
```

## Observability (OBS-01, OBS-02, OBS-03)

### Structured access logs

Each request emits one JSON line on stdout (`access` logger):

| Field | Description |
|-------|-------------|
| `request_id` | Matches `X-Request-Id` on the response |
| `user_id` | From `X-User-Id` when valid; else `null` |
| `route` | Request path |
| `method` | HTTP method |
| `status_code` | Response status |
| `latency_ms` | Request latency |
| `outcome` | `success`, `client_error`, or `server_error` |
| `timestamp` | UTC ISO-8601 |

ERROR-level logs use single-line JSON with `level`, `message`, `timestamp`, `logger`, and optional `exception`.

### Prometheus metrics

`GET /metrics/` exposes counters:

| Counter | Meaning |
|---------|---------|
| `zchat_branches_created_total` | Threads created with root branch |
| `zchat_forks_attempted_total` | Fork operations attempted |
| `zchat_forks_rejected_stream_lock_total` | Forks blocked by stream lock |
| `zchat_merges_queued_total` | New merge events enqueued |
| `zchat_merges_succeeded_total` | Merge worker successes |
| `zchat_merges_dlq_total` | Merge events in DLQ |
| `zchat_summarizer_fallbacks_total` | Summarizer fallback path |
| `zchat_unhandled_exceptions_total` | Unhandled exceptions |

### Settings

| Env var | Purpose |
|---------|---------|
| `FF_PRIVATE_ALPHA` | `1` enables gated alpha routes; `0` returns 404 on gated paths |
| `SENTRY_DSN` | Optional Sentry DSN; unset disables error reporting |

Production env template: `.env.prod.example` at repo root. Deploy runbook: [docs/deploy.md](../docs/deploy.md).

## Summarization eval (OBS-04)

Offline quality baseline against the real `ContextService` summarizer path with a
deterministic stub (no network):

```bash
uv run python -m eval.summarization
```

Writes `eval/reports/summarization-baseline.json` and exits **1** when any corpus
fixture fails rule checks.

## Migrations

From `backend/`:

```bash
uv run alembic upgrade head
```

## Branch listing (Phase 2)

`GraphRepository.list_branches_keyset(...)` uses explicit keyset pagination:

- `after_created_at`: timestamp anchor from last row on the previous page
- `after_id`: branch id anchor from last row on the previous page
- `limit`: page size, hard-capped at `100`

Rows are returned in deterministic creation order: `ORDER BY branches.created_at ASC, branches.id ASC`.

## Phase 3 schema & identity

After pulling Phase 3 changes, apply migrations:

```bash
uv run alembic upgrade head
```

Revision `0002_messages_fork_stream` adds `messages`, `fork_events`, and branch stream-lock columns (`is_streaming`, `stream_started_at`).

### Dev identity (IDEN-01)

Resolution order for `current_user.id`:

1. `X-User-Id` request header (when present)
2. `DEV_USER_ID` in `.env` (optional Pydantic-validated UUID)
3. Built-in default `00000000-0000-4000-8000-000000000001` (`DEFAULT_DEV_USER_ID` in `app/settings.py`)

Dev-only probe route: `GET /api/v1/me` returns `{"user_id": "<uuid>"}`.

### Error envelope

Business errors return `{ "code", "message", "details" }` JSON. Standard codes include `FORBIDDEN`, `VALIDATION_ERROR`, `STREAM_LOCK_ACTIVE`, and `FORK_TARGET_NOT_FORKABLE`.

## Phase 3 API

All graph routes are under the **`/api/v1`** prefix. Send **`X-User-Id`** (UUID) on every request when simulating a dev user; the backend resolves identity from that header, then `DEV_USER_ID`, then the built-in default UUID.

| Method | Path | Success | Notes |
|--------|------|---------|-------|
| `GET` | `/api/v1/threads` | **200** | Owner-scoped thread list for History rail; keyset on `(created_at, id)` desc |
| `POST` | `/api/v1/threads` | **201** | Creates thread + root branch; empty transcript (zero messages) |
| `GET` | `/api/v1/threads/{thread_id}/branches` | **200** | Keyset branch listing for an owned thread |
| `GET` | `/api/v1/branches/{branch_id}/messages` | **200** | Cursor-paginated messages including `merge_block` rows |
| `GET` | `/api/v1/merge-events/{merge_event_id}` | **200** | Owner-checked merge status for client polling |
| `POST` | `/api/v1/branches/{branch_id}/fork` | **201** / **200** | Fork from assistant/system message; **200** + `existing: true` on idempotent replay |
| `POST` | `/api/v1/branches/{branch_id}/stream/start` | **200** | Stub stream lock — sets `is_streaming` |
| `POST` | `/api/v1/branches/{branch_id}/stream/end` | **200** | Clears stream lock |
| `POST` | `/api/v1/branches/{branch_id}/merge` | **201** / **200** | Enqueue merge-back to parent; **200** + `existing: true` on idempotent replay |
| `POST` | `/api/v1/branches/{branch_id}/messages` | **200** (SSE) | Unified chat stream (Phase 4) |

### Phase 4 merge queue

Child branch merges insights back to its **parent** via a durable `merge_events` row (`status=pending` until the worker applies). The worker appends a structured **`merge_block`** message on the parent transcript (not raw replay).

- **Idempotency:** send a stable `idempotency_key` in the merge body; replays return **200** with `existing: true` and do not enqueue a second block.
- **Canonical ordering:** when multiple merges target the same parent, blocks append in `(created_at ASC, merge_event_id ASC)` order even if events arrive out of order.
- **Retries / DLQ:** failures retry with `next_retry_at = now + MERGE_RETRY_BASE_SECONDS * 2**(attempt_count-1)` until `MERGE_MAX_ATTEMPTS`, then `status=dlq`.
- **Operator visibility:** `GET /api/v1/admin/merge-queue/dlq` and `GET /api/v1/admin/merge-queue/pending` (dev identity via `X-User-Id`).

Env tunables (see `backend/.env.example`): `MERGE_MAX_ATTEMPTS`, `MERGE_RETRY_BASE_SECONDS`.

### Error codes

| HTTP | `code` | When |
|------|--------|------|
| **403** | `FORBIDDEN` | Valid UUID does not own the thread/branch (audit log emitted) |
| **409** | `STREAM_LOCK_ACTIVE` | Fork/merge blocked while `is_streaming`; `details` includes `branch_id`, `stream_started_at`, `hint` |
| **422** | `FORK_TARGET_NOT_FORKABLE` | Fork target is a user message (assistant/system only) |
| **422** | `VALIDATION_ERROR` | Missing/invalid body fields (e.g. `client_request_id` required on fork) |
| **422** | `MERGE_NO_PARENT` | Merge requested on a root branch with no parent |

Frontend dev identity: set **`VITE_DEV_USER_ID`** in `.env`; `frontend/src/lib/api-client.ts` attaches matching **`X-User-Id`** on every `apiFetch` call.

## Package layout

Application code lives under `app/` (FastAPI `app` instance in `app/main.py`).
