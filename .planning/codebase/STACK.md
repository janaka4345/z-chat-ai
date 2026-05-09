# Technology Stack

**Analysis Date:** 2026-05-10

## Languages

**Primary:**

- **TypeScript** (ES2022 target) — UI and SSR in `frontend/src/**/*.ts`, `frontend/src/**/*.tsx`; config in `frontend/tsconfig.json`, `frontend/vite.config.ts`.
- **Python** `>=3.13` — backend service; pinned locally to **3.13** in `backend/.python-version` (see `backend/pyproject.toml` `requires-python`).

**Secondary:**

- **CSS** — Tailwind v4 pipeline via `frontend/src/styles.css` and `@tailwindcss/vite` in `frontend/vite.config.ts`.

## Runtime

**Environment:**

- **Node.js** — required for Vite 8 and TanStack Start dev/build; **no** `engines` field in `frontend/package.json` and **no** `.nvmrc`; align Node with Vite 8 / React 19 support when pinning.
- **CPython 3.13+** — `backend/pyproject.toml`, `backend/uv.lock` (`requires-python = ">=3.13"`).

**Package Manager:**

- **pnpm** — `frontend/pnpm-lock.yaml` present; `frontend/package.json` includes `pnpm.onlyBuiltDependencies` for native addons (`esbuild`, `lightningcss`, `msw`).
- **uv** — Python lockfile `backend/uv.lock` (revision 3); install/sync with `uv` per `backend/README.md` (empty placeholder) or standard uv workflows.

## Frameworks

**Core (frontend):**

- **React** `^19.2.0` — `frontend/package.json`.
- **TanStack Start / Router / Query** — `latest` ranges in `frontend/package.json`; wiring in `frontend/vite.config.ts` (`@tanstack/react-start/plugin/vite`), `frontend/src/router.tsx`, `frontend/src/routes/__root.tsx`, `frontend/src/integrations/tanstack-query/root-provider.tsx`, generated `frontend/src/routeTree.gen.ts`.
- **Vite** `^8.0.0` — `frontend/vite.config.ts`, scripts `dev` / `build` / `preview` in `frontend/package.json`.
- **Tailwind CSS** `^4.1.18` — `@tailwindcss/vite` plugin; typography dev: `@tailwindcss/typography`.

**UI / design primitives:**

- **Base UI + shadcn-style stack** — `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`; `frontend/components.json` targets style **base-nova**, icons **lucide**, Tailwind entry `frontend/src/styles.css`.
- **Streamdown + plugins** — `streamdown`, `@streamdown/cjk`, `@streamdown/code`, `@streamdown/math`, `@streamdown/mermaid` for rich assistant rendering (see `frontend/src/components/ai-elements/message.tsx`).
- **Vercel AI SDK (types/UI)** — `ai` `^6.0.176` (e.g. `UIMessage` in `frontend/src/components/ai-elements/message.tsx`).

**Core (backend, declared dependencies):**

- **FastAPI** `>=0.136.1` with **`[standard]`** extra — ASGI app stack; locked **0.136.1** in `backend/uv.lock` (brings **Starlette**, **Pydantic**, optional **uvicorn** `0.46.0`, **httpx**, **email-validator**, CLI tooling, etc.).
- **SQLAlchemy** `>=2.0.49` — ORM (locked **2.0.49**).
- **Alembic** `>=1.18.4` — migrations (locked **1.18.4**).
- **psycopg** `[binary,pool]` `>=3.3.4` — PostgreSQL driver + pool (locked **3.3.4** with `psycopg-binary`, `psycopg-pool`).
- **deepagents** `>=0.5.7` — agent framework (locked **0.5.7**); pulls **LangChain** ecosystem packages (see `INTEGRATIONS.md`).

**Testing:**

- **Vitest** `^4.1.5` — `frontend/package.json` script `test`: `vitest run`; **jsdom** `^28.1.0`, **@testing-library/react** `^16.3.0` for component tests.

**Build / dev:**

- **@vitejs/plugin-react** `^6.0.1`, **TypeScript** `^6.0.2` — `frontend/package.json`.
- **@tanstack/devtools-vite** — dev-only in `frontend/vite.config.ts`.
- **@t3-oss/env-core** + **Zod** `^4.3.6` — validated env in `frontend/src/env.ts`.

## Key Dependencies

**Critical (application behavior):**

- `react` / `react-dom`, TanStack Start/Router/Query — routing, SSR, data fetching (`frontend/src/router.tsx`, routes under `frontend/src/routes/`).
- `ai` — AI chat/message types and future streaming integration on the client.
- `fastapi`, `sqlalchemy`, `alembic`, `psycopg` — intended API + persistence stack for `backend/` (implementation not yet wired in `backend/main.py`).
- `deepagents` — multi-step agents with LangChain backends (transitive LLM clients; see integrations doc).

**Infrastructure / platform libraries (transitive or extras):**

- **uvicorn** `0.46.0` (lockfile) — ASGI server via FastAPI `[standard]`.
- **httpx** — HTTP client via FastAPI standard extra (and cloud CLI dependency chain in lockfile).
- **cryptography** `48.0.0` — present in lockfile (transitive security-sensitive crypto; keep updated with `uv lock`).

## Configuration

**Environment:**

- **Frontend:** `frontend/src/env.ts` — `createEnv` from `@t3-oss/env-core`; client vars prefixed `VITE_` (e.g. optional `VITE_APP_TITLE`); optional `SERVER_URL` on server schema; runtime `import.meta.env`.
- **Backend:** `backend/.env.example` exists for local configuration — **do not commit secrets**; follow project policy and never paste real values into planning docs. Contents were not read during this audit (forbidden path class `.env.*`).

**Build:**

- `frontend/vite.config.ts` — plugins: devtools, Tailwind, TanStack Start, React; `resolve.tsconfigPaths: true` matches `frontend/tsconfig.json` path aliases `#/*` and `@/*` → `./src/*`.
- `frontend/tsconfig.json` — strict TS, bundler resolution, `noEmit`.
- `frontend/components.json` — shadcn/ui generator config + **AI Elements** registry URL `https://ai-sdk.dev/elements/api/registry/{name}.json`.

**Design / product:**

- Workspace rule: read **`DESIGN.md`** (repo root) before UI decisions — stack includes Tailwind + tokens in `frontend/src/styles.css`; visual contract is owned there, not in this doc.

## Platform Requirements

**Development:**

- **Windows** (current workspace) or any OS supported by Node 20+ (recommended) and Python 3.13+.
- Install **pnpm** for `frontend/`, **uv** for `backend/`.
- Run frontend: from `frontend/`, `pnpm dev` (Vite on port **3000** per `package.json` script).

**Production:**

- **Not specified in repo** — no `Dockerfile`, `docker-compose`, or `.github/workflows` detected; target hosting (e.g. Node for SSR bundle, ASGI behind reverse proxy, managed Postgres) is a project decision.

---

*Stack analysis: 2026-05-10*
