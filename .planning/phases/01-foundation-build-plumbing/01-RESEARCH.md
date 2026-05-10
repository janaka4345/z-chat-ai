# Phase 1 — Technical Research

**Phase:** Foundation & Build Plumbing  
**Question answered:** What do we need to know to plan this phase well?

---

## FastAPI + lifespan DB ping

- Use **`lifespan` context manager** (Starlette/FastAPI modern pattern) on `FastAPI(lifespan=...)`: on startup, open engine or use `create_engine` + `conn.execute(text("SELECT 1"))` with psycopg URL from settings; on shutdown dispose engine.
- **`GET /healthz`** should return JSON `{"status":"ok"}` with `200` — ROADMAP success criterion 2; keep response minimal (no DB details in body for security hygiene; failure path returns `503` if ping fails after startup attempt — decide in implementation: either fail process exit on failed ping per D-06, or refuse to mark ready — CONTEXT says successful DB ping before serving; strictest read is **lifespan raises → process does not listen**).
- Package layout: `backend/app/main.py` exposing `app = FastAPI(...)`; run with `uv run uvicorn app.main:app --reload` from `backend/` with `PYTHONPATH` or `[tool.uv]` package layout — **use `backend` as cwd** and `app` as package under `backend/app/__init__.py` + `main.py` per CLAUDE.md.

## Pydantic Settings v2

- Use **`pydantic-settings` `BaseSettings`** with `model_config = SettingsConfigDict(env_file=".env", extra="ignore")`.
- Fields: `database_url: PostgresDsn | str` (required), `app_secret: str` min length ≥16 (required), `openai_api_key: str | None = None` (optional per D-08).
- **Validation:** use field validators or `AfterValidator` for URL scheme `postgresql+psycopg` or `postgresql://` as team prefers; document exact canonical form in `.env.example`.
- **Startup warning:** if `openai_api_key` is None/empty, `logging.warning` once with exact substring suggested in CONTEXT: chat/streaming unavailable until set.

## Docker Compose Postgres

- **Image:** `postgres:16` (not `latest`) per D-05.
- **Volume:** named volume `zchat_pgdata` (or equivalent) per D-04.
- **Ports:** `"${POSTGRES_PORT:-5432}:5432"` pattern for host override.
- **Healthcheck:** `pg_isready` so backend compose-dependent workflows can wait (optional in Phase 1 but good for docs).

## langchain-openai

- Add **`langchain-openai`** to `pyproject.toml`, `uv lock`, verify `uv run python -c "import langchain_openai"` from `backend/` succeeds without network.

## pytest + httpx

- Use **`httpx.ASGITransport(app=app)`** with `AsyncClient` for async FastAPI tests — no live port required for unit ASGI tests.
- Alternatively `TestClient` from Starlette — both acceptable; pick one and document in test file.

## TanStack Start + QueryClientProvider

- **`getContext()`** in `frontend/src/integrations/tanstack-query/root-provider.tsx` already returns `{ queryClient }`; **`setupRouterSsrQueryIntegration`** in `router.tsx` wires SSR.
- Replace stub `TanstackQueryProvider` export with real component: **`QueryClientProvider client={queryClient}`** wrapping `children` in root route's shell — but `queryClient` must be the **same instance** as router context: pass from **`RouterProvider`** context — pattern: in `__root.tsx` use **`useRouteContext({ from: '__root__' })`** or parent passes — TanStack Router provides `context.queryClient` on routes; **`RootDocument`** should wrap `{children}` with `QueryClientProvider` using **`Route.useRouteContext()`** with strict typing from `MyRouterContext`.
- Confirm Start docs: root `component` or `shellComponent` — wrap inside component that has access to router context (not above RouterProvider). **Implementation:** use inner layout component as `component` on root route that reads context and wraps children.

## DESIGN.md token reconciliation

- Remove **duplicate** `@import 'tw-animate-css'` lines (lines 5–7 duplicate).
- Remove **`@fontsource-variable/inter`** and **`Plus Jakarta Sans`** from `--font-sans`; set **`Manrope, sans-serif`**, serif **`Fraunces`**, mono **`IBM Plex Mono`** per DESIGN.md; ensure Fraunces already imported (existing Google Fonts URL may need IBM Plex Mono addition).
- Reconcile **OKLCH tokens** to DESIGN hex where CONTEXT/UI-SPEC demand specific marketing colors — UI-SPEC gives exact hex for accent `#0D9488`; map `--primary` / focus tokens to teal posture as specified in DESIGN Pass 7 (executor reads DESIGN.md tables).

## Risk: backend cwd vs imports

- Tests and uvicorn must agree: **`uv run pytest`** from `backend/` with `pythonpath = [".", "app"]` or package `app` install — research recommends **`backend/pyproject.toml`** `[tool.pytest.ini_options]` `pythonpath = ["."]` and tests importing `from app.main import app`.

---

## Validation Architecture

> Nyquist / execute-phase: Dimension 8 — every task maps to an automated command and sampling rate.

| Dimension | How Phase 1 satisfies it |
|-----------|---------------------------|
| **Automated feedback** | After each task: `uv run pytest` (backend) or `pnpm exec vitest run` (frontend) as appropriate; full wave: run both from repo root or respective dirs. |
| **Wave 0** | No greenfield test framework install — Vitest and pytest already in repo; Wave 0 = ensure `backend/tests/conftest.py` exists if shared fixtures needed. |
| **Contract tests** | `test_health.py` asserts response body `{"status":"ok"}` and status 200; frontend test asserts shell landmark strings from UI-SPEC. |
| **Security sampling** | Plans include `<threat_model>`; verify tasks grep for no secrets in logs beyond masked URLs. |

**Quick run:** `cd backend && uv run pytest -q` (~5s), `cd frontend && pnpm exec vitest run` (~15s).  
**Full suite:** same commands without `-q` for CI parity.

---

## RESEARCH COMPLETE

Research artifact ready for planner and VALIDATION.md derivation.
