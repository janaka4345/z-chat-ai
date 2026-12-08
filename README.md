# z-chat-ai

**z-chat-ai** is a **Branching Chat Canvas** application. Instead of forcing every exploration into a single linear chat thread, conversations live on an interactive spatial canvas where you can fork parallel branches from any message turn, stream AI responses independently, and merge branch outcomes back into parent threads.

## Key Capabilities

- **Spatial Branching Canvas:** Interactive node-and-edge graph powered by `@xyflow/react` with persisted branch layout coordinates, depth-based collapse, minimap, and branch breadcrumbs.
- **Turn-Level Forking & Stream Lock:** Fork a new child branch from any message turn. Active generation enforces a stream lock so forks cannot be created mid-stream.
- **Durable Merge Pipeline:** Merge a branch back into its parent thread as an append-only merge block. Merges are enqueued as idempotent `merge_events` and processed by a background `MergeQueueWorker` with exponential-backoff retries and a Dead Letter Queue (DLQ).
- **Hybrid Context Assembly:** Token-budgeted context assembly (`CONTEXT_TOKEN_THRESHOLD`, `CONTEXT_RECENT_TURNS`) with deterministic summarization fallback (`SUMMARIZER_FALLBACK_TURNS`).
- **Single-User v1 Auth + Ownership Checks:** Dev/alpha identity via `X-User-Id` header or `DEV_USER_ID`, with per-request server-side ownership checks on every endpoint and an `FF_PRIVATE_ALPHA` route gate.

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    Browser["Browser SPA (React 19 + TanStack Router)"] -->|"/api/v1/* (Vite proxy / Caddy)"| API["FastAPI Backend (:8000)"]
    API -->|"deepagents + langchain-openai"| OpenAI["OpenAI API"]
    API -->|"SQLAlchemy 2.0 async (psycopg)"| PG[("PostgreSQL 18 + pgvector")]
    Worker["MergeQueueWorker (lifespan)"] --> PG
```

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 19, TypeScript, Vite 8, TanStack Router (SPA), TanStack Query, `@xyflow/react` v12, AI SDK (`ai`), `streamdown` (`@streamdown/cjk`, `code`, `math`, `mermaid`), Tailwind CSS v4, shadcn `base-nova` (`@base-ui/react`), Lucide icons, `@t3-oss/env-core` + Zod, Biome, Vitest |
| **Backend** | Python 3.13, `uv`, FastAPI, SQLAlchemy 2.0 (async `psycopg`), Alembic, `deepagents`, `langchain-openai`, `pydantic-settings`, `prometheus-client`, `sentry-sdk`, Ruff, `pytest` |
| **Database & Infra** | PostgreSQL 18 (`pgvector/pgvector:pg18`), pgAdmin 4 (dev), Docker Compose (dev & prod), Caddy 2 (production reverse proxy) |

---

## Repository Structure

```text
z-chat-ai/
├── frontend/                 # React 19 + Vite + TanStack Router SPA
│   ├── src/
│   │   ├── components/       # UI primitives (shadcn base-nova) & AI message components
│   │   ├── features/         # Canvas, landing page, and UI feature modules
│   │   ├── integrations/     # TanStack Query provider & devtools
│   │   ├── lib/              # Typed API client, query keys, utilities
│   │   ├── routes/           # File-based TanStack Router routes (/, /canvas)
│   │   └── env.ts            # Zod-validated client/server env schema
│   └── package.json
├── backend/                  # FastAPI + SQLAlchemy 2.0 + deepagents API
│   ├── app/
│   │   ├── api/              # Versioned /api/v1 routers (threads, branches, merge-events, admin)
│   │   ├── auth/             # Dev identity & per-request ownership authorization
│   │   ├── dependencies/     # Feature-flag dependencies (require_private_alpha)
│   │   ├── errors/           # Structured AppError & exception handlers
│   │   ├── models/           # SQLAlchemy 2.0 ORM models
│   │   ├── observability/    # Structured JSON logging, Prometheus metrics, Sentry
│   │   ├── persistence/      # Async engine/session & GraphRepository
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── services/         # Agent runtime, context, fork, merge, stream, merge worker
│   │   ├── main.py           # FastAPI app, lifespan, middleware, /healthz, /metrics
│   │   └── settings.py       # pydantic-settings configuration
│   ├── alembic/              # Database migrations
│   ├── eval/                 # Offline summarization quality evaluation
│   ├── tests/                # pytest unit & golden-path integration tests
│   ├── pyproject.toml
│   └── README.md             # Backend-specific reference
├── docker/                   # Local dev supporting config (pgAdmin)
├── docs/
│   └── deploy.md             # Production VPS deployment & operations runbook
├── docker-compose.yml        # Local dev Postgres & pgAdmin
├── docker-compose.prod.yml   # Production stack (postgres, migrate, backend, frontend, caddy)
├── Caddyfile                 # Production reverse proxy routing
├── DESIGN.md                 # Visual & UI design system contract
├── CODING_STANDARDS.md       # Architectural and code review standards
├── AGENTS.md                 # Project constraints for AI coding assistants
└── TODOS.md                  # Deferred engineering follow-ups
```

---

## Prerequisites

- **Node.js** with **pnpm** (see `frontend/package.json`)
- **Python 3.13** with **[uv](https://docs.astral.sh/uv/)** (see `backend/pyproject.toml`)
- **Docker** with **Docker Compose v2** (`docker compose version`)

---

## Local development {#local-development}

### 1. Configure environment files

| Area | Template | Local file | Notes |
|------|----------|------------|-------|
| Compose | `.env.example` | `.env` | Sets `POSTGRES_PORT` and `DATABASE_URL` |
| Backend | `backend/.env.example` | `backend/.env` | Required: `DATABASE_URL`, `APP_SECRET`; set `OPENAI_API_KEY` for live streaming; set `FF_PRIVATE_ALPHA=1` to enable gated `/api/v1/*` routes |
| Frontend | `frontend/.env.example` | `frontend/.env` | Optional client overrides (`VITE_APP_TITLE`, `VITE_DEV_USER_ID`) |

Generate a server secret for `APP_SECRET` (at least 32 random bytes as hex):

```bash
openssl rand -hex 32
```

> **Note:** Never prefix server secrets with `VITE_`. Client environment variables are validated in [`frontend/src/env.ts`](frontend/src/env.ts).

### 2. Start PostgreSQL

From the **repository root**:

```bash
docker compose up -d postgres
```

This starts `pgvector/pgvector:pg18` on port `5432` (configurable via `POSTGRES_PORT`). An optional pgAdmin service is also defined in `docker-compose.yml` on port `5050` (`docker compose up -d pgadmin`).

### 3. Install backend dependencies, migrate, and run the API

From `backend/`:

```bash
uv sync --group dev
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 4. Install frontend dependencies and start the dev server

In another terminal, from `frontend/`:

```bash
pnpm install
pnpm dev
```

The Vite dev server listens on **`http://localhost:3000`** and proxies `/api/v1/*` requests to `http://127.0.0.1:8000` (see [`frontend/vite.config.ts`](frontend/vite.config.ts)).

---

## Testing, Linting, and Evaluation

### Frontend (`frontend/`)

| Task | Command |
|------|---------|
| Run unit & component tests (Vitest) | `pnpm test` |
| Type-check (`tsc --noEmit`) | `pnpm typecheck` |
| Lint & format check (Biome) | `pnpm lint` |
| Production build | `pnpm build` |

### Backend (`backend/`)

| Task | Command |
|------|---------|
| Run full test suite | `uv run pytest` |
| Run golden-path integration suite (requires Postgres) | `uv run pytest tests/test_golden_path.py` |
| Lint (Ruff) | `uv run ruff check .` |
| Offline summarization eval (no network; writes `eval/reports/summarization-baseline.json`) | `uv run python -m eval.summarization` |

---

## API Overview

Gated `/api/v1/*` routes require `FF_PRIVATE_ALPHA=1` (returning `404` when `0`).

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/healthz` | Service liveness check |
| `GET` | `/metrics/` | Prometheus text exposition (`zchat_*` counters) |
| `GET` | `/api/v1/me` | Current user identity probe (`X-User-Id` / `DEV_USER_ID`) |
| `GET` | `/api/v1/threads` | List threads owned by current user |
| `POST` | `/api/v1/threads` | Create a new thread with a root branch |
| `GET` | `/api/v1/threads/{thread_id}/branches` | List branches in a thread |
| `PATCH` | `/api/v1/threads/{thread_id}/branches/layout` | Batch-update branch canvas layout coordinates |
| `GET` | `/api/v1/branches/{branch_id}/messages` | List messages in a branch |
| `POST` | `/api/v1/branches/{branch_id}/messages` | Append user message and stream assistant response |
| `POST` | `/api/v1/branches/{branch_id}/fork` | Fork a new child branch from a message turn |
| `POST` | `/api/v1/branches/{branch_id}/merge` | Enqueue an idempotent branch merge to parent |
| `POST` | `/api/v1/branches/{branch_id}/stream/start` | Acquire branch stream lock |
| `POST` | `/api/v1/branches/{branch_id}/stream/end` | Release branch stream lock |
| `GET` | `/api/v1/merge-events/{merge_event_id}` | Inspect merge event status |
| `GET` | `/api/v1/admin/merge-queue/pending` | List pending merge queue items |
| `GET` | `/api/v1/admin/merge-queue/dlq` | List dead-lettered merge queue items |

---

## Observability & Production Deployment

- **Structured Access Logs:** Backend stdout emits one JSON object per request (`request_id`, `user_id`, `route`, `method`, `status_code`, `latency_ms`, `outcome`, `timestamp`), correlated with the `X-Request-Id` response header.
- **Prometheus Metrics:** Scraped at `/metrics/` (`zchat_branches_created_total`, `zchat_forks_attempted_total`, `zchat_forks_rejected_stream_lock_total`, `zchat_merges_queued_total`, `zchat_merges_succeeded_total`, `zchat_merges_dlq_total`, `zchat_summarizer_fallbacks_total`, `zchat_unhandled_exceptions_total`).
- **Sentry:** Set `SENTRY_DSN` in the backend environment to enable error reporting.

Full VPS deployment, migrations, TLS, health checks, and rollback procedures are documented in **[docs/deploy.md](docs/deploy.md)**.

Production stack smoke from the repository root (configured via `.env.prod` from `.env.prod.example`):

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

---

## Documentation Index

- **[docs/deploy.md](docs/deploy.md)** — Production VPS deployment, observability, and rollback runbook
- **[backend/README.md](backend/README.md)** — Backend setup, metrics, and evaluation details
- **[DESIGN.md](DESIGN.md)** — UI & visual design system specification
- **[CODING_STANDARDS.md](CODING_STANDARDS.md)** — Engineering and code review standards
- **[AGENTS.md](AGENTS.md)** — Project constraints for AI assistants
- **[TODOS.md](TODOS.md)** — Deferred engineering tasks and follow-ups
