# External Integrations

**Analysis Date:** 2026-05-10

## APIs & External Services

**LLM / AI (frontend):**

- **Vercel AI SDK** — npm package `ai` (`frontend/package.json`); types such as `UIMessage` used in `frontend/src/components/ai-elements/message.tsx`. No provider API keys or `fetch` calls to model endpoints are present in scanned `frontend/src` yet; wire-up typically uses env-backed provider clients when implemented.
- **AI Elements (registry)** — `frontend/components.json` `registries["@ai-elements"]` points to `https://ai-sdk.dev/elements/api/registry/{name}.json` for pulling UI primitives aligned with the AI SDK.

**LLM / AI (backend, transitive via `deepagents`):**

- **`deepagents`** `0.5.7` (`backend/pyproject.toml`, `backend/uv.lock`) depends on:
  - **langchain-anthropic** — Anthropic Claude API usage when agents are configured to use it.
  - **langchain-google-genai** — Google Generative AI when selected.
  - **langchain** / **langchain-core** — orchestration abstractions.
  - **langsmith** — LangSmith tracing/evaluation client (API key typically via LangChain-compatible env vars when enabled — configure only via secure env, never commit).
- **`anthropic`** Python SDK **0.100.0** appears in `backend/uv.lock` as a transitive dependency (used by LangChain Anthropic integrations).

**HTTP / tooling (backend, FastAPI `[standard]`):**

- **httpx** — async-capable HTTP client pulled by FastAPI standard extra (use for outbound REST when implementing services).
- **email-validator** — Pydantic/email validation for request models.
- **fastapi-cli** / **fastapi-cloud-cli** — dev/deploy CLI; **fastapi-cloud-cli** lists **sentry-sdk** as a dependency in the lockfile (optional error reporting path when that CLI stack is used — not necessarily imported by app code).

**Not detected in application source:**

- No direct **Stripe**, **Supabase**, **AWS SDK**, **Twilio**, or **SendGrid** imports under `frontend/src` or `backend/*.py` at audit time.

## Data Storage

**Databases:**

- **PostgreSQL (intended)** — `psycopg[binary,pool]` + **SQLAlchemy** + **Alembic** in `backend/pyproject.toml` imply Postgres (or compatible) as the primary relational store. **No** SQLAlchemy models, engine setup, or Alembic `versions/` directory exist yet under `backend/`; connection strings would live in environment config (see `backend/.env.example` existence only).

**File Storage:**

- **Local / app-defined only** — no S3, GCS, or Azure blob SDK declared in direct dependencies.

**Caching:**

- **None declared** — no Redis or Memcached client in `backend/pyproject.toml` or `frontend/package.json`.

## Authentication & Identity

**Auth provider:**

- **Not implemented** — no OAuth, JWT, session, or auth middleware in `backend/main.py` (placeholder `print`) or TanStack routes reviewed (`frontend/src/routes/index.tsx`, `frontend/src/routes/__root.tsx`).

## Monitoring & Observability

**Error tracking:**

- **Sentry** — only appears as a dependency of **fastapi-cloud-cli** in `backend/uv.lock`, not as a direct app dependency; treat as available if CLI features are used, not as active app instrumentation until wired.

**Logs:**

- **Not standardized** — backend entrypoint is a stub; frontend relies on browser/devtools and TanStack devtools (`frontend/src/routes/__root.tsx`).

**LLM tracing:**

- **LangSmith** (via **langsmith** package from `deepagents`) — use when running LangChain/deepagents workflows; requires LangSmith/LangChain env configuration at runtime (not documented in-repo here).

## CI/CD & Deployment

**Hosting:**

- **Not specified** — no IaC or platform config in repo root.

**CI pipeline:**

- **None detected** — no `.github/workflows/*.yml` (or similar) in workspace at audit time.

## Environment Configuration

**Required env vars:**

- **Frontend:** optional `VITE_APP_TITLE`; optional server-side `SERVER_URL` in schema (`frontend/src/env.ts`). Extend `client` / `server` blocks there when adding API base URLs or feature flags.
- **Backend:** follow **`backend/.env.example`** when implementing FastAPI + database + LLM keys; exact names not quoted in this doc (template file not read per forbidden-files policy).

**Secrets location:**

- Developer machine / deployment secret store only — never commit `.env` files; `.gitignore` should keep them local (verify before first commit of secrets).

## Webhooks & Callbacks

**Incoming:**

- **None** — no FastAPI routes or TanStack API handlers beyond starter UI.

**Outgoing:**

- **None in app code** — future **httpx** / LangChain tool calls would define outbound traffic; **Anthropic** and **Google GenAI** HTTP APIs are reached via LangChain when `deepagents` is used.

---

*Integration audit: 2026-05-10*
