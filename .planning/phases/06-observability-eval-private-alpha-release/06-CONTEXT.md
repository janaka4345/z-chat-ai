# Phase 6: Observability, Eval & Private Alpha Release - Context

**Gathered:** 2026-06-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 6 makes the system **operable and shippable** for a self-hosted private alpha: structured JSON access logs on every API call, operational counters, a minimum error-alert path, a summarization quality eval suite with a baseline pass/fail report, golden-path contract tests for the critical backend flow, the `FF_PRIVATE_ALPHA` gate, production Dockerfiles + compose, and a VPS deploy runbook.

**In scope:** OBS-01 through OBS-05, REL-01 through REL-05 (per `.planning/REQUIREMENTS.md`).

**Out of scope:** OAuth/login, analytics dashboard, merge-queue incident runbook (v2 `OPS-V2-01`), synthetic branch-density load harness (v2 `OPS-V2-02`), admin merge-event replay tool (v2 `OPS-V2-03`), durable `audit_logs` Postgres table, CI pipeline wiring beyond documenting the one-command eval/test invocations, multi-tenant hosting.
</domain>

<decisions>
## Implementation Decisions

### Area 1: Structured logging, counters & alerts (OBS-01–03)
- **D-01:** Extend the existing **`request_id_middleware`** in `backend/app/main.py` to emit one **structured JSON access log line per request** on stdout with fields: `request_id`, `user_id` (when resolved), `route`, `method`, `status_code`, `latency_ms`, `outcome` (`success` | `client_error` | `server_error`).
- **D-02:** Use **stdlib `logging` + JSON formatter** (no structlog dependency in v1) — align field names with the existing **`authz.audit`** logger pattern from Phase 3.
- **D-03:** Expose a **`GET /metrics`** Prometheus text endpoint (via `prometheus_client`) for counters: `branches_created_total`, `forks_attempted_total`, `forks_rejected_stream_lock_total`, `merges_queued_total`, `merges_succeeded_total`, `merges_dlq_total`, `summarizer_fallbacks_total`, `unhandled_exceptions_total`.
- **D-04:** Increment counters at the **service/handler boundary** where the event occurs (fork service, merge worker, context service) — not only in middleware.
- **D-05:** **Error alerts (minimum):** unhandled exceptions log at **`ERROR`** with `request_id` + stack, increment `unhandled_exceptions_total`; optional **Sentry** sink when `SENTRY_DSN` env is set (no-op when absent).
- **D-06:** **Do not** add an `audit_logs` Postgres table in Phase 6 — keep Phase 3 **D-17** structured-log-only audit trail; grep/aggregate from stdout on the VPS.

### Area 2: Summarization eval suite (OBS-04)
- **D-07:** Fixed **in-repo corpus** under `backend/eval/corpus/summarization/` — JSON fixtures describing branch ancestry transcripts + metadata (domain tags, must-retain entities, forbidden hallucination markers).
- **D-08:** Eval runs against the **real `ContextService` summarizer path** with an injectable model callable; default CI/local run uses a **deterministic stub** (no network) so the suite is always runnable offline.
- **D-09:** **Pass/fail bar (v1 baseline):** rule-based checks per fixture — (a) output length within bounds, (b) contains all `must_retain` tokens/phrases, (c) excludes `must_not_contain` patterns, (d) no empty summary when input non-empty. Document scores; **overall pass = all fixtures pass**.
- **D-10:** Write report to **`backend/eval/reports/summarization-baseline.json`** (timestamp, per-fixture results, overall pass/fail). Overwrite on each run; commit an initial baseline snapshot once established.
- **D-11:** Single CI-runnable command documented in README: **`uv run python -m eval.summarization`** (package under `backend/eval/`).

### Area 3: Golden-path contract tests (OBS-05)
- **D-12:** **Backend API-only** golden-path suite in **`backend/tests/test_golden_path.py`** using existing **`httpx.AsyncClient` + ASGI transport** patterns from `conftest.py` — no browser E2E in Phase 6.
- **D-13:** Inject **stub `AgentRuntime`** (deterministic token stream + summarizer) — same boundary used in Phase 4 stream tests; no live OpenAI in golden-path CI.
- **D-14:** Required scenarios (one module, parametrized or sequential subtests):
  1. create-thread → first-message stream → fork-from-assistant-message → child-stream → merge-back success
  2. summarizer-failure → `warning.kind == "summarizer_fallback"` path
  3. auth-forbidden (`403`) on foreign-owned branch
  4. fork-during-stream → `409 STREAM_LOCK_ACTIVE`
- **D-15:** Assert **structured log lines** and **counter increments** for at least one representative request per scenario (log capture fixture — caplog or stdout handler in test).

### Area 4: `FF_PRIVATE_ALPHA` gate (REL-01)
- **D-16:** Add **`ff_private_alpha: bool`** to `Settings` (env `FF_PRIVATE_ALPHA`, default **`false`** in `.env.example` for safe local dev; prod compose sets `1`).
- **D-17:** When **`FF_PRIVATE_ALPHA=0`**, all routes under **`/api/v1/branches/*`**, **`POST /api/v1/threads`**, and **admin merge/DLQ routes** return **`404 Not Found`** with the standard error envelope shape (no feature leakage via 403).
- **D-18:** **Always reachable when flag off:** `GET /healthz`, `GET /api/v1/me` (dev identity probe), `GET /metrics` (ops).
- **D-19:** Implement gate as a **FastAPI router dependency** applied to gated routers — not per-handler copy-paste.
- **D-20:** Frontend: when bootstrap/thread API returns **404** on gated routes, show a **minimal full-page “Private alpha not enabled”** state (design tokens from `DESIGN.md`) — no canvas shell with broken data fetches.

### Area 5: Production Docker & VPS topology (REL-02–04)
- **D-21:** **`backend/Dockerfile`:** Python **3.13**, **`uv`** for lockfile install, **`uvicorn app.main:app`** on port **8000**, non-root user, `alembic upgrade head` as documented pre-start step (entrypoint script or compose one-shot migrate service).
- **D-22:** **`frontend/Dockerfile`:** multi-stage — **pnpm build** (`vite build`) then production serve via TanStack Start/Vite preview pattern documented in Dockerfile comments; expose **3000**.
- **D-23:** **`docker-compose.prod.yml`** at repo root wires: **postgres** (reuse pg18 image/volume pattern from dev compose), **backend**, **frontend**, **Caddy** reverse proxy (path-based or subdomain routing: `/api` → backend, `/` → frontend). TLS optional for local prod smoke (`localhost`); VPS runbook documents real domain + Caddy auto-TLS.
- **D-24:** Secrets via **env files only** — `.env.prod.example` at root listing `DATABASE_URL`, `APP_SECRET`, `OPENAI_API_KEY`, `FF_PRIVATE_ALPHA`, optional `SENTRY_DSN`; never bake secrets into images.
- **D-25:** Keep existing **`docker-compose.yml`** as **dev** (Postgres + pgAdmin); prod uses **`docker-compose.prod.yml`** only (roadmap criterion 7).

### Area 6: Deploy runbook (REL-05)
- **D-26:** Add **`docs/deploy.md`** with first-time VPS bring-up, env file placement, **`docker compose -f docker-compose.prod.yml up --build -d`**, **`alembic upgrade head`** migration step, health checks, and **rollback** (pin previous image tag + `alembic downgrade -1` guidance).
- **D-27:** Root **`README.md`** gets a **“Production deployment”** section that links to `docs/deploy.md` and lists the one-liner smoke command from roadmap criterion 7.
- **D-28:** Rollback scope for v1: **redeploy previous compose image digests** + documented Alembic downgrade for the Phase 6 migration only if forward migration was applied — no automated blue/green.

### User directive
- **D-29:** User delegated all six discuss areas to **Claude's recommended defaults** aligned with CEO self-hosted VPS posture and prior phase contracts — no per-question back-and-forth.

### Claude's Discretion
- Exact JSON log field ordering and whether to add `trace_id` alongside `request_id`.
- Prometheus metric naming prefixes (`zchat_*` vs bare names).
- Corpus fixture count (recommend 8–12 diverse deep-dive snippets).
- Caddy vs nginx if Caddy proves awkward on Windows dev smoke tests (prefer Caddy for VPS TLS simplicity).
- Migrate service as compose `depends_on` one-shot vs backend entrypoint — planner picks simplest reliable pattern.

### Folded Todos
_(None — TODOS.md ops items reviewed and deferred to v2.)_
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and requirements
- `.planning/ROADMAP.md` — Phase 6 goal, success criteria (OBS-01–05, REL-01–05).
- `.planning/REQUIREMENTS.md` — OBS-01 through OBS-05, REL-01 through REL-05 acceptance text.
- `.planning/PROJECT.md` — Self-hosted Docker VPS, structured logs baseline, feature-flagged alpha.

### Locked review decisions
- `CEO-REVIEW.md` — Hybrid adaptive context / summarizer fallback expectations for eval alignment.
- `ENG-REVIEW.md` — Contract test strategy, golden-path + edge-contract coverage posture.
- `TODOS.md` — Ops runbook/harness items explicitly deferred to v2 (do not fold into Phase 6).

### Prior phase context
- `.planning/phases/03-identity-ownership-branch-fork-api/03-CONTEXT.md` — Error envelope, stream lock, authz audit log fields (D-17–D-20).
- `.planning/phases/04-ai-streaming-context-merge-pipeline/04-CONTEXT.md` — SSE endpoint, summarizer fallback warning, merge queue/DLQ semantics.
- `.planning/phases/05-canvas-ui-shell-topology-navigation/05-CONTEXT.md` — Frontend API client, merge UX (unchanged; gated bootstrap only in Phase 6).

### Implementation anchors (live code)
- `backend/app/main.py` — `request_id_middleware`, lifespan, merge worker startup.
- `backend/app/request_context.py` — `request_id_ctx` for log correlation.
- `backend/app/auth/authorization.py` — `authz.audit` structured WARNING logs.
- `backend/app/settings.py` — Pydantic settings pattern; add `ff_private_alpha`, optional `sentry_dsn`.
- `backend/app/services/context_service.py` — Summarizer + fallback path for eval suite.
- `backend/app/services/merge_worker.py` — DLQ/retry counters integration point.
- `backend/tests/conftest.py` — ASGI client, DB fixtures, stub runtime patterns.
- `docker-compose.yml` — Dev Postgres reference (prod compose is separate file).
- `README.md` — Extend with production deployment pointer.
- `frontend/src/lib/api-client.ts` — Handle gated 404 bootstrap.
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable assets
- `request_id_middleware` + `request_id_ctx` — correlation ID already propagated to responses and authz audit logs.
- `authz.audit` logger — JSON-shaped WARNING lines for 403; extend same schema family for access logs.
- `backend/tests/conftest.py` — `AsyncClient`, `db_session`, `OWNER_USER_ID` / `NON_OWNER_USER_ID`, Alembic upgrade per test module.
- Phase 4 stream/merge tests — stub `AgentRuntime` injection boundary for golden-path reuse.
- Root `docker-compose.yml` — Postgres 18 + healthcheck pattern to mirror in prod compose.

### Established patterns
- Pydantic settings with env aliases in `backend/app/settings.py`.
- Standard API error envelope `{ code, message, details }` — use for gated 404 if envelope applies, or bare 404 per REL-01 literal.
- pytest + httpx ASGI integration tests against live Postgres (skip when DB unavailable).
- `#/` frontend imports, TanStack Query for API bootstrap.

### Integration points
- New logging/metrics middleware or dependencies wrapping existing routers in `backend/app/api/`.
- New `backend/eval/` package + `backend/tests/test_golden_path.py`.
- New `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.prod.yml`, `docs/deploy.md`.
- Settings gate dependency on branch/thread/admin routers.
- Frontend bootstrap error state in home/canvas route when thread API 404s.

### Constraints to preserve
- No secrets in logs or VITE_ client env for server keys.
- Fork lock and merge idempotency contracts unchanged — golden-path must not weaken them.
- Self-hosted single VPS — avoid managed-service assumptions (no Vercel/K8s).
</code_context>

<specifics>
## Specific Ideas

- User asked for **recommended defaults across all areas** — optimize for **solo operator on a small VPS**: grep-friendly stdout logs, scrapeable `/metrics`, offline-runnable eval, API-only golden-path, conservative feature gate (404 not 403), Caddy reverse proxy, runbook in `docs/deploy.md` with README link.

</specifics>

<deferred>
## Deferred Ideas

- **`audit_logs` Postgres table** — Phase 3 noted Phase 6 *may* add; deferred — stdout JSON remains source of truth for v1.
- **Merge-queue incident runbook** (`TODOS.md` §1) — v2 `OPS-V2-01`; requires richer ops signals than Phase 6 minimum.
- **Synthetic branch-density load harness** (`TODOS.md` §2) — v2 `OPS-V2-02`.
- **Admin merge-event replay tool** (`TODOS.md` §3) — v2 `OPS-V2-03`.
- **Browser E2E golden-path** (Playwright) — future phase; Phase 6 backend contract tests satisfy OBS-05.
- **GitHub Actions CI workflow** — document commands; wire workflow file in a follow-up if desired.

### Reviewed Todos (not folded)
- Merge-queue incident runbook — belongs in v2 ops milestone, not Phase 6 scope.
- Branch-density load harness — performance harness is post-alpha.
- Admin merge-event replay — operator tooling beyond private alpha release.

</deferred>

---

*Phase: 06-Observability, Eval & Private Alpha Release*
*Context gathered: 2026-06-06*
