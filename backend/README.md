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

## Package layout

Application code lives under `app/` (FastAPI `app` instance in `app/main.py`).
