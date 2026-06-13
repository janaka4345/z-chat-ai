# Phase 6: Observability, Eval & Private Alpha Release - Research

**Researched:** 2026-06-06
**Domain:** Structured observability, offline eval harness, API contract tests, feature-flagged release, self-hosted Docker VPS deploy
**Confidence:** HIGH

## Summary

Phase 6 layers operability and shippability onto an already-complete backend (Phases 3–4) and canvas UI (Phase 5). The codebase already provides the hardest integration anchors: `request_id_middleware` + `request_id_ctx`, `authz.audit` JSON WARNING lines, injectable `AgentRuntime` / `ContextService.summarize_fn`, pytest + `httpx.AsyncClient` ASGI tests against live Postgres, and dev `docker-compose.yml` Postgres 18 healthchecks. Phase 6 work is mostly **additive modules** (logging formatter, metrics registry, eval package, Docker/prod compose, runbook) plus **router-level gating** — not a redesign.

**Primary recommendation:** Extend `request_id_middleware` for JSON access logs; centralize Prometheus counters in `app/observability/metrics.py` incremented at existing service boundaries; mount `GET /metrics` via `prometheus_client.make_asgi_app()`; add optional `sentry_sdk.init` when `SENTRY_DSN` is set; implement `FF_PRIVATE_ALPHA` as `APIRouter(dependencies=[Depends(require_private_alpha)])` on gated routers; ship prod stack as `docker-compose.prod.yml` with postgres healthcheck → one-shot `migrate` service → backend + frontend + Caddy; document `uv run python -m eval.summarization` and golden-path tests in README.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Area 1: Structured logging, counters & alerts (OBS-01–03)
- **D-01:** Extend the existing **`request_id_middleware`** in `backend/app/main.py` to emit one **structured JSON access log line per request** on stdout with fields: `request_id`, `user_id` (when resolved), `route`, `method`, `status_code`, `latency_ms`, `outcome` (`success` | `client_error` | `server_error`).
- **D-02:** Use **stdlib `logging` + JSON formatter** (no structlog dependency in v1) — align field names with the existing **`authz.audit`** logger pattern from Phase 3.
- **D-03:** Expose a **`GET /metrics`** Prometheus text endpoint (via `prometheus_client`) for counters: `branches_created_total`, `forks_attempted_total`, `forks_rejected_stream_lock_total`, `merges_queued_total`, `merges_succeeded_total`, `merges_dlq_total`, `summarizer_fallbacks_total`, `unhandled_exceptions_total`.
- **D-04:** Increment counters at the **service/handler boundary** where the event occurs (fork service, merge worker, context service) — not only in middleware.
- **D-05:** **Error alerts (minimum):** unhandled exceptions log at **`ERROR`** with `request_id` + stack, increment `unhandled_exceptions_total`; optional **Sentry** sink when `SENTRY_DSN` env is set (no-op when absent).
- **D-06:** **Do not** add an `audit_logs` Postgres table in Phase 6 — keep Phase 3 **D-17** structured-log-only audit trail; grep/aggregate from stdout on the VPS.

#### Area 2: Summarization eval suite (OBS-04)
- **D-07:** Fixed **in-repo corpus** under `backend/eval/corpus/summarization/` — JSON fixtures describing branch ancestry transcripts + metadata (domain tags, must-retain entities, forbidden hallucination markers).
- **D-08:** Eval runs against the **real `ContextService` summarizer path** with an injectable model callable; default CI/local run uses a **deterministic stub** (no network) so the suite is always runnable offline.
- **D-09:** **Pass/fail bar (v1 baseline):** rule-based checks per fixture — (a) output length within bounds, (b) contains all `must_retain` tokens/phrases, (c) excludes `must_not_contain` patterns, (d) no empty summary when input non-empty. Document scores; **overall pass = all fixtures pass**.
- **D-10:** Write report to **`backend/eval/reports/summarization-baseline.json`** (timestamp, per-fixture results, overall pass/fail). Overwrite on each run; commit an initial baseline snapshot once established.
- **D-11:** Single CI-runnable command documented in README: **`uv run python -m eval.summarization`** (package under `backend/eval/`).

#### Area 3: Golden-path contract tests (OBS-05)
- **D-12:** **Backend API-only** golden-path suite in **`backend/tests/test_golden_path.py`** using existing **`httpx.AsyncClient` + ASGI transport** patterns from `conftest.py` — no browser E2E in Phase 6.
- **D-13:** Inject **stub `AgentRuntime`** (deterministic token stream + summarizer) — same boundary used in Phase 4 stream tests; no live OpenAI in golden-path CI.
- **D-14:** Required scenarios (one module, parametrized or sequential subtests):
  1. create-thread → first-message stream → fork-from-assistant-message → child-stream → merge-back success
  2. summarizer-failure → `warning.kind == "summarizer_fallback"` path
  3. auth-forbidden (`403`) on foreign-owned branch
  4. fork-during-stream → `409 STREAM_LOCK_ACTIVE`
- **D-15:** Assert **structured log lines** and **counter increments** for at least one representative request per scenario (log capture fixture — caplog or stdout handler in test).

#### Area 4: `FF_PRIVATE_ALPHA` gate (REL-01)
- **D-16:** Add **`ff_private_alpha: bool`** to `Settings` (env `FF_PRIVATE_ALPHA`, default **`false`** in `.env.example` for safe local dev; prod compose sets `1`).
- **D-17:** When **`FF_PRIVATE_ALPHA=0`**, all routes under **`/api/v1/branches/*`**, **`POST /api/v1/threads`**, and **admin merge/DLQ routes** return **`404 Not Found`** with the standard error envelope shape (no feature leakage via 403).
- **D-18:** **Always reachable when flag off:** `GET /healthz`, `GET /api/v1/me` (dev identity probe), `GET /metrics` (ops).
- **D-19:** Implement gate as a **FastAPI router dependency** applied to gated routers — not per-handler copy-paste.
- **D-20:** Frontend: when bootstrap/thread API returns **404** on gated routes, show a **minimal full-page “Private alpha not enabled”** state (design tokens from `DESIGN.md`) — no canvas shell with broken data fetches.

#### Area 5: Production Docker & VPS topology (REL-02–04)
- **D-21:** **`backend/Dockerfile`:** Python **3.13**, **`uv`** for lockfile install, **`uvicorn app.main:app`** on port **8000**, non-root user, `alembic upgrade head` as documented pre-start step (entrypoint script or compose one-shot migrate service).
- **D-22:** **`frontend/Dockerfile`:** multi-stage — **pnpm build** (`vite build`) then production serve via TanStack Start/Vite preview pattern documented in Dockerfile comments; expose **3000**.
- **D-23:** **`docker-compose.prod.yml`** at repo root wires: **postgres** (reuse pg18 image/volume pattern from dev compose), **backend**, **frontend**, **Caddy** reverse proxy (path-based or subdomain routing: `/api` → backend, `/` → frontend). TLS optional for local prod smoke (`localhost`); VPS runbook documents real domain + Caddy auto-TLS.
- **D-24:** Secrets via **env files only** — `.env.prod.example` at root listing `DATABASE_URL`, `APP_SECRET`, `OPENAI_API_KEY`, `FF_PRIVATE_ALPHA`, optional `SENTRY_DSN`; never bake secrets into images.
- **D-25:** Keep existing **`docker-compose.yml`** as **dev** (Postgres + pgAdmin); prod uses **`docker-compose.prod.yml`** only (roadmap criterion 7).

#### Area 6: Deploy runbook (REL-05)
- **D-26:** Add **`docs/deploy.md`** with first-time VPS bring-up, env file placement, **`docker compose -f docker-compose.prod.yml up --build -d`**, **`alembic upgrade head`** migration step, health checks, and **rollback** (pin previous image tag + `alembic downgrade -1` guidance).
- **D-27:** Root **`README.md`** gets a **“Production deployment”** section that links to `docs/deploy.md` and lists the one-liner smoke command from roadmap criterion 7.
- **D-28:** Rollback scope for v1: **redeploy previous compose image digests** + documented Alembic downgrade for the Phase 6 migration only if forward migration was applied — no automated blue/green.

#### User directive
- **D-29:** User delegated all six discuss areas to **Claude's recommended defaults** aligned with CEO self-hosted VPS posture and prior phase contracts — no per-question back-and-forth.

### Claude's Discretion
- Exact JSON log field ordering and whether to add `trace_id` alongside `request_id`.
- Prometheus metric naming prefixes (`zchat_*` vs bare names).
- Corpus fixture count (recommend 8–12 diverse deep-dive snippets).
- Caddy vs nginx if Caddy proves awkward on Windows dev smoke tests (prefer Caddy for VPS TLS simplicity).
- Migrate service as compose `depends_on` one-shot vs backend entrypoint — planner picks simplest reliable pattern.

### Deferred Ideas (OUT OF SCOPE)
- **`audit_logs` Postgres table** — stdout JSON remains source of truth for v1.
- **Merge-queue incident runbook** (`TODOS.md` §1) — v2 `OPS-V2-01`.
- **Synthetic branch-density load harness** (`TODOS.md` §2) — v2 `OPS-V2-02`.
- **Admin merge-event replay tool** (`TODOS.md` §3) — v2 `OPS-V2-03`.
- **Browser E2E golden-path** (Playwright) — future phase.
- **GitHub Actions CI workflow** — document commands; wire workflow file in a follow-up if desired.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| OBS-01 | Structured JSON logs (request id, user id, route, latency, outcome) per API call | Extend `request_id_middleware`; stdlib `JsonFormatter` on `access` logger; field alignment with `authz.audit` |
| OBS-02 | Counters for branches/forks/merges/summarizer fallbacks | `prometheus_client.Counter` in `app/observability/metrics.py`; increments at fork/merge/context/worker boundaries |
| OBS-03 | Error alerts (log + counter; Sentry optional) | Global `Exception` handler + `unhandled_exceptions_total`; `sentry_sdk.init` gated on `SENTRY_DSN` |
| OBS-04 | Summarization eval suite + baseline report | `backend/eval/` package, corpus fixtures, `ContextService` + stub `summarize_fn`, `eval/reports/summarization-baseline.json` |
| OBS-05 | Golden-path contract tests | `test_golden_path.py` reusing Phase 4 stream/merge/fork/authz patterns + log/metrics assertions |
| REL-01 | `FF_PRIVATE_ALPHA` gates branch/merge endpoints with 404 | `Settings.ff_private_alpha`; `require_private_alpha` router dependency on gated routers |
| REL-02 | Backend Dockerfile (Python 3.13 + uv + uvicorn) | `ghcr.io/astral-sh/uv:python3.13-trixie-slim` pattern; `uv sync --locked`; non-root user |
| REL-03 | Frontend Dockerfile (SSR production server) | Multi-stage pnpm build; `node .output/server/index.mjs` per TanStack Start hosting guide |
| REL-04 | Prod compose (app + db + reverse proxy) | `docker-compose.prod.yml`: postgres → migrate one-shot → backend/frontend → Caddy |
| REL-05 | Deploy runbook in README | `docs/deploy.md` + README production section with smoke one-liner |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| JSON access logs | API / Backend | — | Emitted in `request_id_middleware` after response; stdout on VPS |
| Authz audit logs (existing) | API / Backend | — | `authz.audit` logger in authorization layer — unchanged |
| Prometheus `/metrics` | API / Backend | CDN / Static — | Scrape target on backend; Caddy may path-route `/metrics` |
| Counter increments | API / Backend (services) | — | Business events occur in fork/merge/context/worker services |
| Sentry error sink | API / Backend | — | SDK init in `main.py` lifespan/startup; env-gated |
| Summarization eval | API / Backend (offline CLI) | — | No HTTP; runs `python -m eval.summarization` against `ContextService` |
| Golden-path tests | Test harness | API / Backend | httpx ASGI client exercises API contracts |
| `FF_PRIVATE_ALPHA` gate | API / Backend | Frontend (UX) | 404 enforced server-side; frontend shows static gate page on bootstrap 404 |
| Production Docker images | CDN / Static + API | Database | Built artifacts; no business logic |
| Alembic migrate | Database / Storage | API / Backend | One-shot compose service before backend starts |
| Caddy reverse proxy | CDN / Static | — | Terminates HTTP/TLS; routes `/api` → backend, `/` → frontend |
| Deploy runbook | Docs / Ops | — | Human operator on VPS; not runtime code |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `prometheus-client` | 0.25.0 [VERIFIED: PyPI registry] | Counter metrics + `/metrics` ASGI mount | Official Prometheus Python client; `make_asgi_app()` integrates with FastAPI [CITED: prometheus/client_python docs via Context7] |
| `sentry-sdk` | 2.61.1 [VERIFIED: PyPI registry] | Optional error alerting | Official Sentry Python SDK; auto-enables FastAPI integration when `fastapi` installed [CITED: docs.sentry.io/platforms/python/integrations/fastapi/] |
| stdlib `logging` + `json` | Python 3.13 | Structured JSON access logs | Locked by D-02; no structlog |
| `uv` + `uvicorn` | 0.8.17 local / 0.46.0 lockfile | Backend image build + ASGI serve | Project standard; official Docker guide [CITED: docs.astral.sh/uv/guides/integration/docker/] |
| `pnpm` + Vite 8 + TanStack Start | lockfile ranges | Frontend prod build + Node server | Hosting guide specifies `vite build` + `node .output/server/index.mjs` [CITED: tanstack.com/start hosting guide via Context7] |
| Caddy 2 | latest stable image [ASSUMED] | VPS reverse proxy + auto-TLS | Locked by D-23; simpler TLS than nginx for solo operator |
| Postgres 18 (pgvector image) | same as dev compose | Prod database | Reuse `pgvector/pgvector:pg18` healthcheck pattern from `docker-compose.yml` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `pytest` + `pytest-asyncio` + `httpx` | lockfile | Golden-path + observability tests | Already in `backend/pyproject.toml` dev group |
| `alembic` | lockfile | Prod schema migrate | One-shot compose `migrate` service |
| `caplog` / custom `logging.Handler` | stdlib | Log assertion in tests | D-15 log capture |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| stdlib JSON formatter | `python-json-logger` | Violates D-02 (no extra logging dep); custom `logging.Formatter` is ~15 lines |
| `make_asgi_app()` mount | Hand-rolled `generate_latest` route | `make_asgi_app()` is official FastAPI pattern [CITED: prometheus client_python FastAPI docs] |
| Caddy | nginx | Caddy auto-TLS is simpler for solo VPS; nginx if Windows smoke blocks Caddy |
| Compose migrate one-shot | Entrypoint `alembic && uvicorn` | One-shot avoids multi-worker migration races [CITED: Docker Compose `service_completed_successfully`] |
| `vite preview` | `node .output/server/index.mjs` | Preview is dev-oriented; TanStack Start hosting guide recommends `.output/server` for Node deploy |

**Installation (backend):**
```bash
cd backend && uv add prometheus-client 'sentry-sdk[fastapi]'
```

**Version verification:**
```bash
pip index versions prometheus-client   # 0.25.0
pip index versions sentry-sdk          # 2.61.1
```

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| `prometheus-client` | PyPI | ~8+ yrs | High (Prometheus official) | github.com/prometheus/client_python | OK | Approved |
| `sentry-sdk` | PyPI | ~8+ yrs | High (Sentry official) | github.com/getsentry/sentry-python | OK | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none

**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
                    ┌─────────────────────────────────────────┐
                    │              Caddy (:80/:443)            │
                    │  /api/* ──► backend:8000                 │
                    │  /*     ──► frontend:3000                │
                    └───────────────┬─────────────────────────┘
                                    │
              ┌─────────────────────┴─────────────────────┐
              ▼                                           ▼
    ┌─────────────────────┐                    ┌─────────────────────┐
    │  FastAPI backend    │                    │ TanStack Start SSR  │
    │  request_id_mw      │                    │ (Node .output/server)│
    │  access JSON logs   │                    │ gate page on 404     │
    │  /healthz /metrics  │                    └─────────────────────┘
    │  /api/v1/me (open)  │
    │  gated routers ─────┼──► FF_PRIVATE_ALPHA=0 → 404
    │  services ──────────┼──► counters.inc()
    │  merge worker       │
    └──────────┬──────────┘
               │
               ▼
    ┌─────────────────────┐
    │  Postgres 18        │◄── migrate (one-shot, alembic upgrade head)
    └─────────────────────┘

Offline (CI / operator):
  uv run python -m eval.summarization  ──► ContextService + stub LLM
  pytest tests/test_golden_path.py     ──► httpx ASGI + stub AgentRuntime
```

### Recommended Project Structure

```text
backend/
├── app/
│   ├── observability/
│   │   ├── logging.py      # JsonFormatter, access logger setup
│   │   └── metrics.py      # Counter definitions + inc_* helpers
│   ├── dependencies/
│   │   └── feature_flags.py  # require_private_alpha
│   └── main.py             # middleware, /metrics mount, Sentry init, exception handler
├── eval/
│   ├── __init__.py
│   ├── summarization/
│   │   ├── __main__.py     # CLI entry: python -m eval.summarization
│   │   ├── runner.py       # corpus load, ContextService, rules, report write
│   │   └── rules.py        # must_retain / must_not_contain / length checks
│   ├── corpus/summarization/*.json
│   └── reports/summarization-baseline.json
├── tests/
│   └── test_golden_path.py
├── Dockerfile
└── scripts/docker-entrypoint.sh   # optional; prefer compose migrate service

frontend/
├── Dockerfile
└── src/features/canvas/private-alpha-gate.tsx  # full-page gate (D-20)

repo root/
├── docker-compose.prod.yml
├── Caddyfile
├── .env.prod.example
└── docs/deploy.md
```

### Pattern 1: JSON access log in `request_id_middleware`

**What:** Capture `time.perf_counter()` before `call_next`, emit one JSON line after response with outcome derived from `status_code`.

**When to use:** Every HTTP request (including `/healthz`, `/metrics`; exclude only if planner adds explicit skip list).

**Example:**
```python
# Pattern aligned with authz.audit (backend/app/auth/authorization.py)
import json
import logging
import time
from uuid import UUID

access_log = logging.getLogger("access")

def _outcome(status: int) -> str:
    if status < 400:
        return "success"
    if status < 500:
        return "client_error"
    return "server_error"

def _resolve_user_id(request: Request) -> str | None:
    header = request.headers.get("X-User-Id")
    if not header:
        return None
    try:
        return str(UUID(header))
    except ValueError:
        return None

@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = str(uuid4())
    token = request_id_ctx.set(request_id)
    started = time.perf_counter()
    try:
        response = await call_next(request)
        response.headers["X-Request-Id"] = request_id
        return response
    finally:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        status = getattr(locals().get("response"), "status_code", 500)
        access_log.info(
            json.dumps({
                "request_id": request_id,
                "user_id": _resolve_user_id(request),
                "route": request.url.path,
                "method": request.method,
                "status_code": status,
                "latency_ms": latency_ms,
                "outcome": _outcome(status),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        )
        request_id_ctx.reset(token)
```

**Note:** Use a small `JsonFormatter` on the `access` logger root handler for ERROR paths; access lines can stay `logger.info(json.dumps(...))` to match `authz.audit` exactly [matches existing `emit_authz_denied` pattern].

### Pattern 2: Prometheus counters + FastAPI `/metrics`

**What:** Module-level `Counter` objects; `app.mount("/metrics", make_asgi_app())` on main app (ungated per D-18).

**Example:**
```python
# Source: [CITED: prometheus/client_python — make_asgi_app FastAPI]
from prometheus_client import Counter, make_asgi_app

BRANCHES_CREATED = Counter("zchat_branches_created_total", "Threads with root branch created")
FORKS_ATTEMPTED = Counter("zchat_forks_attempted_total", "Fork attempts")

def inc_fork_attempt() -> None:
    FORKS_ATTEMPTED.inc()

metrics_app = make_asgi_app()
app.mount("/metrics", metrics_app)
```

**Recommendation:** Use `zchat_` prefix (discretion) — avoids collisions if operator runs other exporters on same host.

**Increment map (service boundaries):**

| Counter | Increment location |
|---------|-------------------|
| `branches_created_total` | `threads.create_thread` after successful create OR `GraphRepository.create_thread_with_root_branch` |
| `forks_attempted_total` | `ForkService.fork` entry |
| `forks_rejected_stream_lock_total` | `StreamService` when raising `stream_lock_active` during fork/stream paths |
| `merges_queued_total` | `MergeService.request_merge` when `existing is False` |
| `merges_succeeded_total` | `MergeQueueWorker._process_event` after `mark_merge_succeeded` |
| `merges_dlq_total` | `mark_merge_retry_or_dlq` when status becomes DLQ |
| `summarizer_fallbacks_total` | `ContextService.build_context` when `warning.kind == summarizer_fallback` |
| `unhandled_exceptions_total` | Global `@app.exception_handler(Exception)` |

### Pattern 3: Optional Sentry (env-gated)

**What:** Call `sentry_sdk.init(dsn=...)` only when `settings.sentry_dsn` is truthy, **before** app serves traffic (module level or lifespan startup).

**Example:**
```python
# Source: [CITED: docs.sentry.io/platforms/python/integrations/fastapi/]
import sentry_sdk

def init_sentry(dsn: str | None) -> None:
    if not dsn:
        return
    sentry_sdk.init(
        dsn=dsn,
        traces_sample_rate=0.0,  # v1: errors only, no performance billing surprise
        send_default_pii=False,  # align with project security posture
    )
```

FastAPI integration auto-enables when `fastapi` is installed [CITED: Sentry FastAPI docs]. Unhandled exceptions still need explicit logging + counter per D-05.

### Pattern 4: `FF_PRIVATE_ALPHA` router dependency

**What:** `async def require_private_alpha(settings: Settings = Depends(get_settings))` raises 404 when flag false.

**Example:**
```python
# Source: [CITED: fastapi.tiangolo.com/tutorial/bigger-applications/ — APIRouter dependencies]
from fastapi import APIRouter, Depends

async def require_private_alpha() -> None:
    if not get_settings().ff_private_alpha:
        raise AppError(status_code=404, code="NOT_FOUND", message="Not found", details=None)

gated = APIRouter(dependencies=[Depends(require_private_alpha)])
```

**Router split in `app/api/router.py`:**
- **Ungated:** `GET /healthz`, `GET /metrics`, `GET /api/v1/me` on `app` directly
- **Gated via `include_router(..., dependencies=[Depends(require_private_alpha)])`:**
  - `branches_router` (covers `/branches/*` **and** `/threads/{id}/branches` — see Open Questions)
  - `merge_events_router`
  - `admin_router`
- **`threads_router`:** apply gate only to `POST /threads` unless planner chooses to gate `GET /threads` for cleaner frontend bootstrap (D-20)

Use **404 + standard envelope** via `AppError(status_code=404, ...)` — existing `app_error_handler` already shapes `{code, message, details}`.

### Pattern 5: Summarization eval harness

**What:** Offline module importing `ContextService` with injectable `summarize_fn`; default stub returns deterministic condensed text from input hash.

**Example:**
```python
# backend/eval/summarization/runner.py
async def stub_summarize(text: str) -> str:
    return f"SUMMARY[{len(text)}]: " + " ".join(text.split()[:40])

async def run_fixture(path: Path, session: AsyncSession) -> dict:
    fixture = json.loads(path.read_text())
    # seed DB from fixture["turns"] ...
    service = ContextService(summarize_fn=stub_summarize)
    result = await service.build_context(session, branch_id)
    summary = next((m["content"] for m in result.messages if m["role"] == "system"), "")
    return evaluate_rules(summary, fixture)
```

### Pattern 6: Golden-path test composition

**What:** Sequential API calls in one test (or parametrized scenarios), reusing:
- `set_agent_runtime(AgentRuntime(stream_fn=FakeLlmStream(...)))` from `test_api_stream_pipeline.py`
- `consume_sse` from `conftest.py`
- `seed_thread_with_message` / `seed_branch_chain` fixtures
- `OWNER_USER_ID` / `NON_OWNER_USER_ID` headers

**Metrics assertion:** `GET /metrics` before/after action; parse Prometheus text for `zchat_forks_attempted_total` delta.

**Log assertion:** `caplog.at_level(logging.INFO, logger="access")` or attach `logging.Handler` to `access` logger in fixture.

### Pattern 7: Production Docker topology

**Backend Dockerfile (sketch):**
```dockerfile
# [CITED: docs.astral.sh/uv/guides/integration/docker/]
FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim AS builder
WORKDIR /app
ENV UV_NO_DEV=1 UV_COMPILE_BYTECODE=1
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-install-project
COPY . .
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-editable

FROM python:3.13-slim-trixie
RUN useradd --create-home appuser
COPY --from=builder /app/.venv /app/.venv
WORKDIR /app
COPY --from=builder /app/app ./app
COPY --from=builder /app/alembic ./alembic
COPY --from=builder /app/alembic.ini .
ENV PATH="/app/.venv/bin:$PATH"
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**Frontend Dockerfile (sketch):**
```dockerfile
FROM node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:22-slim
WORKDIR /app
COPY --from=build /app/.output ./.output
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
```

**Compose migrate one-shot (recommended):**
```yaml
# [CITED: docs.docker.com/compose/how-tos/startup-order/]
services:
  postgres:
    image: pgvector/pgvector:pg18
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U zchat -d zchat"]
      interval: 5s
      retries: 5

  migrate:
    build: ./backend
    command: ["alembic", "upgrade", "head"]
    env_file: .env.prod
    depends_on:
      postgres:
        condition: service_healthy

  backend:
    build: ./backend
    depends_on:
      migrate:
        condition: service_completed_successfully
      postgres:
        condition: service_healthy
```

**Caddyfile (path routing):**
```caddyfile
:80 {
  handle /api/* {
    reverse_proxy backend:8000
  }
  handle /healthz {
    reverse_proxy backend:8000
  }
  handle /metrics {
    reverse_proxy backend:8000
  }
  handle {
    reverse_proxy frontend:3000
  }
}
```

### Anti-Patterns to Avoid

- **Logging only in middleware for business counters:** Violates D-04; fork/merge/DLQ events happen off-request in merge worker.
- **structlog / python-json-logger:** Violates D-02.
- **403 for disabled alpha:** Leaks feature existence; use 404 per D-17.
- **Running `alembic upgrade` in every uvicorn worker:** Race on multi-worker; use one-shot migrate service.
- **Baking `.env.prod` into images:** Violates D-24.
- **`vite preview` as production server:** Works for smoke but TanStack Start Node hosting uses `.output/server/index.mjs` [CITED: TanStack Start hosting guide].
- **Prometheus counter assertions without delta:** Counters are monotonic process-global; always compare before/after scrape.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Prometheus text exposition | Custom metrics HTTP handler | `prometheus_client.make_asgi_app()` | Correct `CONTENT_TYPE_LATEST`, histogram/counter formatting |
| JSON log formatting | Print statements | stdlib `logging` + `json.dumps` / small `JsonFormatter` | Grep-friendly stdout; matches `authz.audit` |
| Feature flag per handler | Copy-paste `if not flag: raise` | `APIRouter(dependencies=[...])` | FastAPI-native; OpenAPI-aware |
| Eval LLM calls in CI | Live OpenAI in eval | Injectable `summarize_fn` stub | Offline-runnable per D-08 |
| Reverse proxy TLS | Custom nginx cert scripts | Caddy auto-TLS on VPS | Solo-operator simplicity per D-23 |
| Migration orchestration | Sleep loops in entrypoint | Compose `service_completed_successfully` | Deterministic ordering [CITED: Docker docs] |

**Key insight:** Phase 6 is instrumentation and packaging around existing services — the project's service boundaries (fork, merge worker, context) are already the right counter hook points.

## Common Pitfalls

### Pitfall 1: Route prefix mismatch for feature gate

**What goes wrong:** Gating only paths matching `/api/v1/branches/*` misses `GET /api/v1/threads/{id}/branches` and `GET /api/v1/threads` defined on `branches_router` / `threads_router`.

**Why it happens:** D-17 literal prefix does not match how routers are organized in `backend/app/api/branches.py`.

**How to avoid:** Apply `require_private_alpha` to entire `branches_router`, `merge_events_router`, `admin_router`, and `POST /threads` at minimum; decide explicitly on `GET /threads` for D-20 bootstrap UX.

**Warning signs:** Toggle test passes for `/branches/1/fork` but canvas still loads thread data with `FF_PRIVATE_ALPHA=0`.

### Pitfall 2: Prometheus counter test flakiness

**What goes wrong:** Tests assert absolute counter values; prior tests pollute registry.

**Why it happens:** `prometheus_client` uses a process-global registry.

**How to avoid:** Scrape `/metrics` before/after; assert delta ≥ 1. Optionally reset registry in test-only code (not recommended for production parity).

**Warning signs:** Golden-path passes alone, fails in full suite.

### Pitfall 3: Access log `status_code` on exceptions

**What goes wrong:** Middleware `finally` block logs `500` when `response` undefined after unhandled exception.

**Why it happens:** Exception raised before `call_next` returns.

**How to avoid:** Initialize `response = None`; on exception, set `status_code=500` in `finally`; ensure global exception handler returns `JSONResponse` so middleware sees final status.

**Warning signs:** Missing access log lines for failing requests.

### Pitfall 4: Sentry double-capture noise

**What goes wrong:** Sentry captures exception AND custom handler logs without coordinating.

**Why it happens:** Default Sentry integration captures unhandled exceptions automatically.

**How to avoid:** In global handler: log ERROR + increment counter; return 500 response; let Sentry capture (don't re-raise). Set `traces_sample_rate=0` for v1 cost control.

### Pitfall 5: Frontend gate conflated with auth errors

**What goes wrong:** 403 forbidden shows same UI as 404 alpha gate.

**Why it happens:** `history-rail.tsx` treats 403 and 404 identically today (clears thread state).

**How to avoid:** New `PrivateAlphaGate` component triggers only on 404 from thread **create/list bootstrap** paths; keep distinct copy for 403.

### Pitfall 6: TanStack Start build output path

**What goes wrong:** Dockerfile `CMD` points to wrong entry after `vite build`.

**Why it happens:** TanStack Start emits `.output/server/index.mjs`, not `dist/server`.

**How to avoid:** Verify `pnpm build` locally once; document path in Dockerfile comment; smoke with `docker compose -f docker-compose.prod.yml up --build`.

### Pitfall 7: Windows prod compose smoke with Caddy

**What goes wrong:** Caddy bind / TLS issues on Windows Docker Desktop.

**Why it happens:** Host networking differences.

**How to avoid:** Use `:80` HTTP-only `Caddyfile` for local smoke; document Linux VPS for TLS. nginx fallback remains discretion if blocked.

## Code Examples

### Stdlib JSON Formatter (no third-party)

```python
# Source: [CITED: docs.python.org logging — Formatter subclass pattern]
import json
import logging
from datetime import datetime, timezone

class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload)
```

### Global unhandled exception handler

```python
# Source: [CITED: FastAPI exception handlers pattern in app/main.py]
import logging
from fastapi import Request
from fastapi.responses import JSONResponse

log = logging.getLogger(__name__)

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = request_id_ctx.get() or ""
    log.exception("unhandled exception request_id=%s", request_id)
    UNHANDLED_EXCEPTIONS.inc()
    return JSONResponse(
        status_code=500,
        content={"code": "INTERNAL_ERROR", "message": "Internal server error", "details": None},
    )
```

### Settings fields

```python
# pydantic-settings bool coercion for FF_PRIVATE_ALPHA=0|1
ff_private_alpha: bool = Field(default=False, validation_alias="FF_PRIVATE_ALPHA")
sentry_dsn: str | None = Field(default=None, validation_alias="SENTRY_DSN")
```

### Golden-path fork-during-stream (sketch)

```python
# Reuses test_api_stream_pipeline + test_api_fork patterns
set_agent_runtime(AgentRuntime(stream_fn=blocking_stream))
async with api_client.stream("POST", f"/api/v1/branches/{branch.id}/messages", ...) as resp:
    assert resp.status_code == 200
    fork_resp = await api_client.post(f"/api/v1/branches/{branch.id}/fork", json={...})
    assert fork_resp.status_code == 409
    assert fork_resp.json()["code"] == "STREAM_LOCK_ACTIVE"
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Plain uvicorn logs | Structured JSON access logs | Phase 6 | Grep/aggregate on VPS |
| No metrics endpoint | Prometheus `/metrics` | Phase 6 | Operator scrape target |
| Dev compose only | `docker-compose.prod.yml` + Caddy | Phase 6 | VPS bring-up |
| Manual QA | Eval CLI + golden-path pytest | Phase 6 | Offline CI commands |

**Deprecated/outdated:**
- `backend/main.py` print stub — replaced in Phase 1; prod uses `app.main:app`.
- `vite preview` as primary prod serve — superseded by `.output/server/index.mjs` for TanStack Start Node hosting [CITED: TanStack Start hosting guide].

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `pnpm build` emits `.output/server/index.mjs` for this TanStack Start version | Standard Stack | Frontend Dockerfile CMD wrong — verify in Wave 0 |
| A2 | Pydantic Settings coerces `FF_PRIVATE_ALPHA=1` / `0` to bool | Pattern 4 | Gate always false/true — add explicit validator if not |
| A3 | Phase 6 needs no new Alembic revision (observability-only) | Deploy | D-28 downgrade guidance may be N/A |
| A4 | Caddy `caddy:2` image works on Windows Docker for HTTP smoke | Pitfall 7 | Fall back to nginx per discretion |
| A5 | `GET /threads` remains ungated per literal D-17 | Open Questions | Frontend may need gate on GET too for D-20 |

## Open Questions

1. **Should `GET /api/v1/threads` be gated when `FF_PRIVATE_ALPHA=0`?**
   - What we know: D-17 lists `POST /threads` and `/branches/*`; REL-01 says branch/merge endpoints; frontend bootstrap calls `GET /threads`.
   - What's unclear: Whether empty thread list vs 404 is desired for alpha-off UX.
   - Recommendation: Gate `GET /threads` too for consistent D-20 full-page gate; document in plan as explicit interpretation of REL-01.

2. **Phase 6 Alembic migration — any schema change?**
   - What we know: No `audit_logs` table; observability is stdout/metrics.
   - Recommendation: Skip new revision unless a deploy-metadata table is added; runbook notes "no Phase 6 schema change" if so.

3. **`trace_id` alongside `request_id`?**
   - Recommendation: Omit in v1 unless OpenTelemetry added later; `request_id` sufficient for solo VPS grep.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Frontend Docker build | ✓ | v22.22.0 | — |
| Python | Backend / eval / pytest | ✓ | 3.13.7 | — |
| uv | Backend lockfile sync | ✓ | 0.8.17 | pip + venv (slower) |
| pnpm | Frontend build | ✓ | 11.5.2 | npm (not lockfile-safe) |
| Docker | Prod compose smoke | ✓ | 29.2.1 | VPS-only deploy |
| Postgres (local) | Integration tests | ✗ CLI | — | `docker compose up postgres`; tests skip if unreachable |
| pg_isready (host) | — | ✗ | — | Use container healthcheck in compose |

**Missing dependencies with no fallback:**
- None for implementation — all phase deliverables buildable with available tooling.

**Missing dependencies with fallback:**
- Host Postgres: Docker dev compose (existing pattern in `conftest.py` skip logic).

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | pytest 8.x + pytest-asyncio + httpx [VERIFIED: backend/pyproject.toml] |
| Config file | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| Quick run command | `cd backend && uv run pytest tests/test_golden_path.py -x` |
| Full suite command | `cd backend && uv run pytest` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| OBS-01 | JSON access log per request | integration | `uv run pytest tests/test_golden_path.py -k access_log -x` | ❌ Wave 0 |
| OBS-02 | Counter increments on fork/merge/fallback | integration | `uv run pytest tests/test_golden_path.py -k metrics -x` | ❌ Wave 0 |
| OBS-03 | Unhandled exception logs + counter | integration | `uv run pytest tests/test_observability.py -k unhandled -x` | ❌ Wave 0 |
| OBS-04 | Eval corpus pass/fail report | smoke/CLI | `uv run python -m eval.summarization` | ❌ Wave 0 |
| OBS-05 | Golden-path four scenarios | integration | `uv run pytest tests/test_golden_path.py -x` | ❌ Wave 0 |
| REL-01 | FF_PRIVATE_ALPHA toggle 404/200 | integration | `uv run pytest tests/test_feature_flag.py -x` | ❌ Wave 0 |
| REL-02 | Backend image builds | manual/smoke | `docker build -f backend/Dockerfile backend` | ❌ Wave 0 |
| REL-03 | Frontend image builds | manual/smoke | `docker build -f frontend/Dockerfile frontend` | ❌ Wave 0 |
| REL-04 | Prod compose up | manual/smoke | `docker compose -f docker-compose.prod.yml up --build -d` | ❌ Wave 0 |
| REL-05 | Runbook completeness | manual | Review `docs/deploy.md` checklist | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `uv run pytest tests/test_golden_path.py tests/test_health.py -x`
- **Per wave merge:** `cd backend && uv run pytest`
- **Phase gate:** `uv run pytest` + `uv run python -m eval.summarization` + prod compose smoke

### Wave 0 Gaps

- [ ] `backend/app/observability/logging.py` — JsonFormatter + access logger wiring
- [ ] `backend/app/observability/metrics.py` — Counter definitions
- [ ] `backend/app/dependencies/feature_flags.py` — `require_private_alpha`
- [ ] `backend/tests/test_golden_path.py` — OBS-05 scenarios
- [ ] `backend/tests/test_feature_flag.py` — REL-01 toggle matrix
- [ ] `backend/tests/test_observability.py` — OBS-01/03 focused tests (or fold into golden-path per D-15)
- [ ] `backend/eval/summarization/` package + corpus fixtures
- [ ] `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`
- [ ] `docs/deploy.md`, `.env.prod.example`
- [ ] `prometheus-client`, `sentry-sdk` in `backend/pyproject.toml`
- [ ] `frontend/src/features/canvas/private-alpha-gate.tsx` — D-20 gate page

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (v1 stub) | Existing `X-User-Id` / `DEV_USER_ID` unchanged |
| V3 Session Management | no | — |
| V4 Access Control | yes | Existing ownership checks + 404 feature gate (no 403 leakage) |
| V5 Input Validation | yes | Pydantic settings + existing request schemas |
| V6 Cryptography | partial | `APP_SECRET` in env only; `send_default_pii=False` for Sentry |

### Known Threat Patterns for FastAPI + Docker VPS

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Secret leakage in logs | Information disclosure | Never log `OPENAI_API_KEY`, `APP_SECRET`, `DATABASE_URL`; redact in Sentry |
| Feature enumeration | Information disclosure | 404 not 403 when alpha off (D-17) |
| Unhandled exception stack traces to clients | Information disclosure | Generic 500 envelope; full trace in logs/Sentry only |
| Prometheus `/metrics` exposure | Information disclosure | Acceptable for v1 solo VPS; restrict via Caddy IP allowlist in runbook optional note |
| SQL injection | Tampering | SQLAlchemy parameterized queries (existing) |
| Supply-chain in new deps | Tampering | slopcheck OK on prometheus-client + sentry-sdk |

## Project Constraints (from .cursor/rules/)

No `.cursor/rules/` directory found in the repository. Project constraints flow from `CLAUDE.md` / `AGENTS.md`:

- Read `DESIGN.md` before UI gate page (D-20).
- Self-hosted Docker VPS; no managed Postgres/Vercel/K8s for v1.
- GSD workflow: phase artifacts drive execution.
- Never `VITE_`-prefix server secrets.
- Per-request ownership checks preserved in golden-path tests.

## Sources

### Primary (HIGH confidence)
- `/prometheus/client_python` (Context7) — `make_asgi_app`, `Counter`, `generate_latest`
- [docs.sentry.io/platforms/python/integrations/fastapi/](https://docs.sentry.io/platforms/python/integrations/fastapi/) — init, FastAPI integration behavior
- [docs.astral.sh/uv/guides/integration/docker/](https://docs.astral.sh/uv/guides/integration/docker/) — uv Docker patterns
- [tanstack.com/start hosting guide](https://tanstack.com/start/latest/docs/framework/react/guide/hosting.md) — `node .output/server/index.mjs`
- [fastapi.tiangolo.com/tutorial/bigger-applications/](https://fastapi.tiangolo.com/tutorial/bigger-applications/) — `APIRouter(dependencies=[...])`
- [docs.docker.com/compose/how-tos/startup-order/](https://docs.docker.com/compose/how-tos/startup-order/) — `service_completed_successfully`
- Codebase: `backend/app/main.py`, `authorization.py`, `context_service.py`, `tests/test_api_stream_pipeline.py`, `docker-compose.yml`

### Secondary (MEDIUM confidence)
- Docker Compose init-container pattern articles — migrate one-shot (cross-checked with Docker official docs)
- FastAPI feature-flag dependency pattern (GitHub issue + official router docs)

### Tertiary (LOW confidence)
- Caddy Windows Docker smoke — not verified in this session (A4)

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — PyPI versions verified, slopcheck OK, Context7 + official docs for prometheus/sentry/uv/TanStack
- Architecture: **HIGH** — maps directly to existing service boundaries and CONTEXT decisions
- Pitfalls: **MEDIUM** — route-prefix gate ambiguity and TanStack output path need Wave 0 verification

**Research date:** 2026-06-06
**Valid until:** 2026-07-06 (30 days — stable stack; re-verify TanStack Start build output if frontend deps change)
