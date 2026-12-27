# Production deployment runbook

Solo-operator guide for first-time VPS bring-up, smoke verification, observability, eval commands, and rollback. Local development remains on `docker compose up -d postgres` (see [README.md](../README.md#local-development)).

## Prerequisites

| Requirement | Notes |
|-------------|-------|
| **Docker** + **Docker Compose v2** | `docker compose version` |
| **VPS** | 1 vCPU / 2 GB RAM minimum for private alpha; scale up for heavier eval or concurrent streams |
| **Domain** (optional) | Required for automatic TLS on a real VPS; HTTP-only smoke works without one |
| **Git** | Clone this repository on the VPS |

Secrets never go into Docker images. Runtime configuration lives in **`.env.prod` at the repository root** (see [D-24](../.planning/phases/06-observability-eval-private-alpha-release/06-CONTEXT.md)); compose mounts it via `env_file` on `postgres`, `migrate`, `backend`, and `worker`.

`z-chat-ai` supports **dual deployment topologies**:
- **Self-hosted Docker Compose** (`docker-compose.prod.yml`): Postgres + one-shot `migrate` + `backend` + standalone `worker` + static Nginx `frontend` + `caddy`.
- **Serverless Vercel** (`backend/vercel.json` + `frontend/vercel.json`): FastAPI serverless function + Vercel Cron invoking `GET /api/v1/internal/merge-queue/tick` (also accepts `POST`) + static Vite SPA on Vercel CDN.

## First-time bring-up

### 1. Clone and configure environment

```bash
git clone <your-repo-url> z-chat-ai
cd z-chat-ai
cp .env.prod.example .env.prod
```

Edit `.env.prod` on the VPS (repo root — **not** inside a container):

| Variable | Purpose |
|----------|---------|
| `POSTGRES_PASSWORD` | Postgres credential; must match the password embedded in `DATABASE_URL` |
| `DATABASE_URL` | `postgresql+psycopg://zchat:<password>@postgres:5432/zchat` |
| `ENV` | `prod` (or `staging`) in deployed environments; disables raw `X-User-Id` fallback and requires HMAC bearer tokens |
| `APP_SECRET` | Server secret, ≥32 random bytes (`openssl rand -hex 32`); signs/verifies HMAC bearer tokens |
| `ADMIN_USER_IDS` | Comma-separated UUID allowlist for `/api/v1/admin/*` endpoints (fails closed when empty in non-dev) |
| `CRON_SECRET` | Bearer secret for `GET`/`POST /api/v1/internal/merge-queue/tick` (falls back to `APP_SECRET` when unset) |
| `STREAM_LOCK_TTL_SECONDS` | Auto-expiry TTL for stale branch stream locks (default `120`) |
| `ENABLE_IN_PROCESS_MERGE_WORKER` | Keep `false` in production (use standalone `worker` or Vercel Cron); set `true` only for single-process local dev |
| `RATE_LIMIT_ENABLED` | Enable/disable `slowapi` rate limiting (default `true`) |
| `OPENAI_API_KEY` | Required for live LLM streaming |
| `FF_PRIVATE_ALPHA` | `1` exposes gated alpha routes; `0` returns 404 on gated paths |
| `SENTRY_DSN` | Optional error reporting (unset = disabled) |
| `DEV_USER_ID` | Optional single-user identity in `ENV=dev` when `X-User-Id` header is absent |

Use placeholders from [`.env.prod.example`](../.env.prod.example) only — never commit real secrets.

### 2. Start the production stack

From the repository root:

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

This builds and starts, in order:

1. **`postgres`** — `pgvector/pgvector:pg18`; credentials from `env_file: .env.prod` (not compose interpolation)
2. **`migrate`** — one-shot `alembic upgrade head`; must succeed before backend and worker start
3. **`backend`** — FastAPI on port 8000 (internal; in-process merge worker disabled by default)
4. **`worker`** — standalone merge-queue worker (`python -m app.worker`) claiming due merges via `SELECT ... FOR UPDATE SKIP LOCKED`
5. **`frontend`** — static Vite SPA served by `nginx:alpine` on port 3000 with SPA `try_files` fallback and immutable `/assets/` caching
6. **`caddy`** — reverse proxy on `${CADDY_HTTP_PORT:-80}`

### Vercel Serverless Deployment

When deploying on Vercel (`backend/vercel.json` + `frontend/vercel.json`):

- Set `ENV=prod`, `DATABASE_URL`, `APP_SECRET`, `ADMIN_USER_IDS`, `CRON_SECRET`, `OPENAI_API_KEY`, and `FF_PRIVATE_ALPHA=1` in the backend project environment variables.
- `backend/vercel.json` schedules a Vercel Cron job calling `GET /api/v1/internal/merge-queue/tick` every minute (the endpoint also accepts `POST` for manual calls), authenticated via `Authorization: Bearer <CRON_SECRET>` (falling back to `APP_SECRET`), running one bounded `SKIP LOCKED` batch.
- Mint private-alpha bearer tokens for operators/users via `uv run python -m app.cli.mint_token <user-uuid>` and configure `VITE_API_AUTH_TOKEN` in the frontend deployment environment if needed.

Stack definition: [`docker-compose.prod.yml`](../docker-compose.prod.yml). Proxy routes: [`Caddyfile`](../Caddyfile) — `/api/*`, `/healthz`, `/metrics*` → backend; all other paths → frontend.

### 3. Migrations

The **`migrate`** service runs automatically on every `up`. If it failed or you need to re-run manually:

```bash
docker compose -f docker-compose.prod.yml run --rm migrate
```

Equivalent command inside the backend image: `alembic upgrade head`.

**Phase 6 note:** Observability work added no new Alembic revision. A fresh deploy applies existing migrations only; rollback is usually redeploy-only (see [Rollback](#rollback)).

## Health checks

Replace `localhost` with your domain or VPS IP. Caddy listens on port 80 by default.

```bash
# Liveness
curl -sf http://localhost/healthz
# Expected: {"status":"ok"} or similar 200 body

# Prometheus metrics (Caddy proxies /metrics* to follow FastAPI mount redirect)
curl -sf http://localhost/metrics/ | head
# Expected: text exposition with zchat_* counters

# Authenticated identity probe (in ENV=prod, use a token minted via `python -m app.cli.mint_token <uuid>`; X-User-Id is dev-only)
curl -sf http://localhost/api/v1/me \
  -H "Authorization: Bearer <minted-token>"
# Expected: {"user_id":"<uuid>"}
```

Frontend SPA smoke:

```bash
curl -sf -o /dev/null -w "%{http_code}\n" http://localhost/
# Expected: 200
```

## TLS (VPS with domain)

The checked-in [`Caddyfile`](../Caddyfile) binds `:80` for local HTTP smoke. On a VPS with a real domain, replace the site block with your hostname so Caddy obtains certificates automatically, for example:

```caddyfile
your-domain.example {
    # same handle blocks as :80
}
```

Re-deploy Caddy after editing: `docker compose -f docker-compose.prod.yml up -d caddy`.

## Observability

### Structured access logs

Backend stdout emits one JSON object per request on the `access` logger:

| Field | Description |
|-------|-------------|
| `request_id` | Correlates with `X-Request-Id` response header |
| `user_id` | From `X-User-Id` when valid UUID; else `null` |
| `route` | Request path |
| `method` | HTTP method |
| `status_code` | Response status |
| `latency_ms` | Round-trip latency |
| `outcome` | `success`, `client_error`, or `server_error` |
| `timestamp` | UTC ISO-8601 |

Grep container logs:

```bash
docker compose -f docker-compose.prod.yml logs -f backend | grep '"route"'
```

ERROR-level application logs use single-line JSON (`level`, `message`, `timestamp`, `logger`, optional `exception`).

### Prometheus metrics

Scrape `GET /metrics/` (via Caddy: `/metrics` or `/metrics/`). Counter names:

| Counter | Meaning |
|---------|---------|
| `zchat_branches_created_total` | Threads created with root branch |
| `zchat_forks_attempted_total` | Fork operations attempted |
| `zchat_forks_rejected_stream_lock_total` | Forks blocked by stream lock |
| `zchat_merges_queued_total` | New merge events enqueued |
| `zchat_merges_succeeded_total` | Merge worker successes |
| `zchat_merges_dlq_total` | Merge events in DLQ |
| `zchat_summarizer_fallbacks_total` | Context summarizer fallback path |
| `zchat_unhandled_exceptions_total` | Unhandled exceptions |

### Sentry

Set `SENTRY_DSN` in `.env.prod` and restart backend. Leave unset to disable.

## Eval and test operator commands

Run from a machine with the backend source and database reachable (local dev with Postgres, or `docker compose exec backend` with dev deps — prefer local checkout for eval).

From `backend/`:

```bash
# Offline summarization quality baseline (no network; writes eval/reports/summarization-baseline.json)
uv run python -m eval.summarization

# Golden-path integration suite (requires Postgres + migrations)
uv run pytest tests/test_golden_path.py
```

See [backend/README.md](../backend/README.md) for API details and full test suite.

## Feature flag

| Value | Behavior |
|-------|----------|
| `FF_PRIVATE_ALPHA=1` | Gated alpha routes active (production smoke default in `.env.prod.example`) |
| `FF_PRIVATE_ALPHA=0` | Gated routes return **404** |

Change in `.env.prod`, then: `docker compose -f docker-compose.prod.yml up -d backend`.

## Rollback

v1 rollback is **manual** — no blue/green automation.

### 1. Redeploy previous images

Before upgrading, note running image IDs:

```bash
docker compose -f docker-compose.prod.yml images
```

To roll back:

1. Check out the previous git tag or commit on the VPS.
2. Rebuild and restart: `docker compose -f docker-compose.prod.yml up --build -d`
3. **Or** pin digests/tags in compose overrides / `docker compose pull` for previously published tags, then `up -d`.

Frontend and backend images are built from [`backend/Dockerfile`](../backend/Dockerfile) and [`frontend/Dockerfile`](../frontend/Dockerfile) (frontend production image serves the Vite SPA bundle via `nginx:alpine` on port `3000`).

### 2. Database downgrade (only if a forward migration ran)

Phase 6 shipped **no new schema**. If you did not apply a new Alembic revision, skip this step — rollback is redeploy-only.

If a forward migration was applied and you must revert the latest revision:

```bash
docker compose -f docker-compose.prod.yml run --rm backend alembic downgrade -1
```

Then redeploy the previous application images. **Warning:** downgrades can fail if new code depended on new columns; prefer restoring from Postgres backup on production data.

### 3. Verify after rollback

Repeat [Health checks](#health-checks). Confirm `FF_PRIVATE_ALPHA` and secrets in `.env.prod` are unchanged unless intentionally rotated.

## Quick reference

| Action | Command |
|--------|---------|
| Prod smoke (build + start) | `docker compose -f docker-compose.prod.yml up --build -d` |
| Local dev Postgres only | `docker compose up -d postgres` |
| Re-run migrations | `docker compose -f docker-compose.prod.yml run --rm migrate` |
| Tail backend logs | `docker compose -f docker-compose.prod.yml logs -f backend` |
| Stop stack | `docker compose -f docker-compose.prod.yml down` |
