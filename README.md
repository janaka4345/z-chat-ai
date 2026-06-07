# z-chat-ai

Branching chat canvas — local development baseline.

## Prerequisites

- **Node.js** with **pnpm** (see `frontend/package.json` for tooling)
- **uv** and **Python 3.13** for the backend (`backend/pyproject.toml`)
- **Docker** for local Postgres

## Frontend

From `frontend/`:

```bash
pnpm dev
```

Dev server listens on **port 3000** (see `frontend/package.json`).

Copy `frontend/.env.example` to `frontend/.env` when you add client env vars.

## Backend

From `backend/`:

```bash
cd backend && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `APP_SECRET`.

## Database

From the **repository root**:

```bash
docker compose up -d postgres
```

Uses `postgres:16` with defaults documented in `.env.example`.

## Environment files

| Area     | Template              | Local file    |
|----------|----------------------|---------------|
| Compose  | `.env.example` (root) | `.env` (root) |
| Frontend | `frontend/.env.example` | `frontend/.env` |
| Backend  | `backend/.env.example`  | `backend/.env`  |

## Local development {#local-development}

1. Start Postgres (`docker compose up -d postgres` from the repo root).
2. Configure `backend/.env` and run the API (`uv run uvicorn …` above).
3. In another terminal, run `pnpm dev` from `frontend/`.

## Production deployment

Full VPS runbook: **[docs/deploy.md](docs/deploy.md)** (first-time bring-up, migrations, health checks, observability, rollback).

Production smoke from the repository root:

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

Local development Postgres stays on the dev compose file only:

```bash
docker compose up -d postgres
```
