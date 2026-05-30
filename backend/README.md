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

Rows are returned in canonical tree order: `ORDER BY branches.path ASC, branches.id ASC`.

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

## Package layout

Application code lives under `app/` (FastAPI `app` instance in `app/main.py`).
