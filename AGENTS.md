# CLAUDE.md

Project notes for AI assistants working in this repository.

## Design System

Always read `DESIGN.md` before making any visual or UI decisions.
All font choices, colors, spacing, motion, and aesthetic direction are defined there.
Do not deviate without explicit user approval.
When testing or reviewing UI, flag any implementation that diverges from `DESIGN.md`.

<!-- GSD:project-start source:PROJECT.md -->
## Project

**z-chat-ai — Branching Chat Canvas**

A web app that turns linear AI chat into a navigable branch topology on an infinite canvas. Users fork any assistant message into a new thread, explore detours, and merge insights back into the parent — with a minimap, breadcrumbs, and depth-based collapse keeping orientation intact as branch counts grow. The v1 wedge is **solo deep-dive learners** running locally with their own LLM key, not team collaboration.

**Core Value:** A learner can complete a planned `A → B → C` deep-dive across many forks **without losing orientation** — every detour stays first-class, re-entry takes ≤ 2 interactions, and exploration never erases the planned path.

### Constraints

- **Auth (v1):** Single-user / dev-only. Server-side ownership checks must still exist on every endpoint so the OAuth-later swap is mechanical, not a rewrite.
- **LLM provider:** OpenAI only for v1 (via `langchain-openai`). No multi-provider router yet, but route through deepagents so swapping later is bounded.
- **Database:** Local Postgres in Docker. No SQLite fallback path. SQLAlchemy + Alembic from day one (migrations in repo).
- **Frontend stack:** TanStack Start + React 19 + Tailwind v4 + shadcn `base-nova`. Use `#/*` import alias, explicit `.ts`/`.tsx` extensions, `import type` per `verbatimModuleSyntax`. Never edit `routeTree.gen.ts`.
- **Backend stack:** FastAPI + SQLAlchemy 2.0 + Alembic + psycopg + deepagents (+ `langchain-openai`). Replace `backend/main.py` stub with a real ASGI app; package layout under `backend/app/` (not ad hoc growth of `main.py`).
- **Design system:** `DESIGN.md` is the source of truth — no UI ships until tokens/fonts/composer/avatars match the locked Pass 7 contract.
- **Streaming + fork lock:** Forks are disallowed while a stream is active (CEO decision). UI must surface this clearly.
- **Merge model:** Append-only merge block in parent thread; merges go through a durable queue + retry worker + DLQ; idempotent on a merge event key.
- **Performance:** Viewport virtualization + depth-based collapse must land before the canvas is exercised at high branch counts; target the 30 / 100 / 300 branch ladder from `TODOS.md` as the harness target later.
- **Deployment:** Self-hosted Docker on a single small VPS. No managed Postgres, no Vercel, no Kubernetes for v1.
- **Security:** Per-request server-side ownership checks even with single-user identity. Never `VITE_`-prefix server secrets. Mirror `frontend/src/env.ts` Zod-style validation on the Python side once the API lands.
- **Tests:** Golden-path + edge-contract strategy from ENG-REVIEW. Add `pytest` + `httpx` to backend deps; co-locate Vitest tests under `frontend/src`.
- **Existing CEO/Eng/Design decisions are LOCKED** — re-opening requires explicit `/gsd-progress` discussion, not silent drift in plans.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->
## Technology Stack

## Languages
- **TypeScript** (ES2022 target) — UI and SSR in `frontend/src/**/*.ts`, `frontend/src/**/*.tsx`; config in `frontend/tsconfig.json`, `frontend/vite.config.ts`.
- **Python** `>=3.13` — backend service; pinned locally to **3.13** in `backend/.python-version` (see `backend/pyproject.toml` `requires-python`).
- **CSS** — Tailwind v4 pipeline via `frontend/src/styles.css` and `@tailwindcss/vite` in `frontend/vite.config.ts`.
## Runtime
- **Node.js** — required for Vite 8 and TanStack Start dev/build; **no** `engines` field in `frontend/package.json` and **no** `.nvmrc`; align Node with Vite 8 / React 19 support when pinning.
- **CPython 3.13+** — `backend/pyproject.toml`, `backend/uv.lock` (`requires-python = ">=3.13"`).
- **pnpm** — `frontend/pnpm-lock.yaml` present; `frontend/package.json` includes `pnpm.onlyBuiltDependencies` for native addons (`esbuild`, `lightningcss`, `msw`).
- **uv** — Python lockfile `backend/uv.lock` (revision 3); install/sync with `uv` per `backend/README.md` (empty placeholder) or standard uv workflows.
## Frameworks
- **React** `^19.2.0` — `frontend/package.json`.
- **TanStack Start / Router / Query** — `latest` ranges in `frontend/package.json`; wiring in `frontend/vite.config.ts` (`@tanstack/react-start/plugin/vite`), `frontend/src/router.tsx`, `frontend/src/routes/__root.tsx`, `frontend/src/integrations/tanstack-query/root-provider.tsx`, generated `frontend/src/routeTree.gen.ts`.
- **Vite** `^8.0.0` — `frontend/vite.config.ts`, scripts `dev` / `build` / `preview` in `frontend/package.json`.
- **Tailwind CSS** `^4.1.18` — `@tailwindcss/vite` plugin; typography dev: `@tailwindcss/typography`.
- **Base UI + shadcn-style stack** — `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`; `frontend/components.json` targets style **base-nova**, icons **lucide**, Tailwind entry `frontend/src/styles.css`.
- **Streamdown + plugins** — `streamdown`, `@streamdown/cjk`, `@streamdown/code`, `@streamdown/math`, `@streamdown/mermaid` for rich assistant rendering (see `frontend/src/components/ai-elements/message.tsx`).
- **Vercel AI SDK (types/UI)** — `ai` `^6.0.176` (e.g. `UIMessage` in `frontend/src/components/ai-elements/message.tsx`).
- **FastAPI** `>=0.136.1` with **`[standard]`** extra — ASGI app stack; locked **0.136.1** in `backend/uv.lock` (brings **Starlette**, **Pydantic**, optional **uvicorn** `0.46.0`, **httpx**, **email-validator**, CLI tooling, etc.).
- **SQLAlchemy** `>=2.0.49` — ORM (locked **2.0.49**).
- **Alembic** `>=1.18.4` — migrations (locked **1.18.4**).
- **psycopg** `[binary,pool]` `>=3.3.4` — PostgreSQL driver + pool (locked **3.3.4** with `psycopg-binary`, `psycopg-pool`).
- **deepagents** `>=0.5.7` — agent framework (locked **0.5.7**); pulls **LangChain** ecosystem packages (see `INTEGRATIONS.md`).
- **Vitest** `^4.1.5` — `frontend/package.json` script `test`: `vitest run`; **jsdom** `^28.1.0`, **@testing-library/react** `^16.3.0` for component tests.
- **@vitejs/plugin-react** `^6.0.1`, **TypeScript** `^6.0.2` — `frontend/package.json`.
- **@tanstack/devtools-vite** — dev-only in `frontend/vite.config.ts`.
- **@t3-oss/env-core** + **Zod** `^4.3.6` — validated env in `frontend/src/env.ts`.
## Key Dependencies
- `react` / `react-dom`, TanStack Start/Router/Query — routing, SSR, data fetching (`frontend/src/router.tsx`, routes under `frontend/src/routes/`).
- `ai` — AI chat/message types and future streaming integration on the client.
- `fastapi`, `sqlalchemy`, `alembic`, `psycopg` — intended API + persistence stack for `backend/` (implementation not yet wired in `backend/main.py`).
- `deepagents` — multi-step agents with LangChain backends (transitive LLM clients; see integrations doc).
- **uvicorn** `0.46.0` (lockfile) — ASGI server via FastAPI `[standard]`.
- **httpx** — HTTP client via FastAPI standard extra (and cloud CLI dependency chain in lockfile).
- **cryptography** `48.0.0` — present in lockfile (transitive security-sensitive crypto; keep updated with `uv lock`).
## Configuration
- **Frontend:** `frontend/src/env.ts` — `createEnv` from `@t3-oss/env-core`; client vars prefixed `VITE_` (e.g. optional `VITE_APP_TITLE`); optional `SERVER_URL` on server schema; runtime `import.meta.env`.
- **Backend:** `backend/.env.example` exists for local configuration — **do not commit secrets**; follow project policy and never paste real values into planning docs. Contents were not read during this audit (forbidden path class `.env.*`).
- `frontend/vite.config.ts` — plugins: devtools, Tailwind, TanStack Start, React; `resolve.tsconfigPaths: true` matches `frontend/tsconfig.json` path aliases `#/*` and `@/*` → `./src/*`.
- `frontend/tsconfig.json` — strict TS, bundler resolution, `noEmit`.
- `frontend/components.json` — shadcn/ui generator config + **AI Elements** registry URL `https://ai-sdk.dev/elements/api/registry/{name}.json`.
- Workspace rule: read **`DESIGN.md`** (repo root) before UI decisions — stack includes Tailwind + tokens in `frontend/src/styles.css`; visual contract is owned there, not in this doc.
## Platform Requirements
- **Windows** (current workspace) or any OS supported by Node 20+ (recommended) and Python 3.13+.
- Install **pnpm** for `frontend/`, **uv** for `backend/`.
- Run frontend: from `frontend/`, `pnpm dev` (Vite on port **3000** per `package.json` script).
- **Not specified in repo** — no `Dockerfile`, `docker-compose`, or `.github/workflows` detected; target hosting (e.g. Node for SSR bundle, ASGI behind reverse proxy, managed Postgres) is a project decision.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

## Repository layout
- **Frontend (TypeScript / React):** `frontend/src/` — TanStack Start, Vite, Tailwind v4.
- **Backend (Python):** `backend/` — `pyproject.toml` declares FastAPI, SQLAlchemy, Alembic, etc.; runnable entry today is a minimal script in `backend/main.py` (not yet structured as a package or API layer).
## Naming patterns
- **Routes (file-based):** `frontend/src/routes/` — use `createFileRoute` per path; root layout in `frontend/src/routes/__root.tsx`; home route in `frontend/src/routes/index.tsx`.
- **Generated router tree:** `frontend/src/routeTree.gen.ts` — do not edit by hand; treat as generated (VS Code marks it readonly in `frontend/.vscode/settings.json`).
- **UI primitives:** `frontend/src/components/ui/*.tsx` — kebab-case filenames (`button.tsx`, `button-group.tsx`), PascalCase component names (`Button`, `ButtonGroup`).
- **Feature / AI UI:** `frontend/src/components/ai-elements/*.tsx` — same PascalCase export pattern.
- **Entry script:** `backend/main.py` — module-level `main()` + `if __name__ == "__main__":` guard is the current pattern.
- **Frontend:** Use `camelCase` for functions and hooks (`getRouter`, `getContext`, `cn`).
- **Backend:** Use `snake_case` for Python functions (`main`).
- **Frontend:** `camelCase` for locals and props; destructure with rest spread for HTML/component props (`...props` on primitives).
- **Exported prop types:** `PascalCase` + `Props` suffix, e.g. `MessageProps`, `MessageContentProps` in `frontend/src/components/ai-elements/message.tsx`.
- **Router context:** interface on the root route, e.g. `MyRouterContext` in `frontend/src/routes/__root.tsx`.
- **Type-only imports:** use `import type { ... }` where values are not needed (see `frontend/src/routes/__root.tsx`, `frontend/src/router.tsx`).
## Code style
- **No committed ESLint, Prettier, or Biome config** was found at the repo root or under `frontend/`. Enforce consistency via editor defaults or add a formatter config later.
- **Quote style is mixed** in the codebase (single quotes in `frontend/src/routes/__root.tsx` and `frontend/src/router.tsx`; double quotes in `frontend/src/components/ui/button.tsx`, `frontend/src/lib/utils.ts`, and `frontend/src/components/ai-elements/message.tsx`). **Prefer aligning new code with the file you are editing** until a formatter is adopted.
- **TypeScript strictness** is defined in `frontend/tsconfig.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports`, `verbatimModuleSyntax: true`, `allowImportingTsExtensions: true`, `noEmit: true`.
- **Use `import type`** for type-only imports to satisfy `verbatimModuleSyntax`.
- **Use explicit `.ts` / `.tsx` extensions** in import specifiers where the project already does (e.g. `import { cn } from "#/lib/utils.ts"` in `frontend/src/components/ui/button.tsx`) — required with the current TS bundler settings.
## Import organization
- **`#/*`** — primary alias to `./src/*` (see `frontend/package.json` `imports` and `frontend/tsconfig.json` `paths`).
- **`@/*`** — duplicate mapping to `./src/*` in `frontend/tsconfig.json` (shadcn `components.json` documents `#/...` aliases). **Prefer `#/` for new internal imports** to match existing shadcn-style paths in `frontend/src/components/`.
- **Cross-package imports within `src`:** prefer `#/...` over deep `../` chains where already established.
- **Same-folder / router glue:** relative imports are fine (e.g. `./routeTree.gen` in `frontend/src/router.tsx`, `../integrations/...` from `frontend/src/routes/__root.tsx`).
## UI and design constraints
- **Read `DESIGN.md` at the repo root** before changing typography, color tokens, spacing, or motion; it defines the product design system (e.g. Manrope/Fraunces/IBM Plex Mono, teal accent posture). **Workspace rules:** UI work must stay aligned with `DESIGN.md` unless the user approves divergence.
- **Styling:** Tailwind utility classes + `cn()` from `frontend/src/lib/utils.ts` (clsx + tailwind-merge). **Variants:** `class-variance-authority` (`cva`) for component variants — see `frontend/src/components/ui/button.tsx`.
- **Primitives:** Base UI + shadcn-style patterns (`frontend/components.json`, style `base-nova`, Lucide icons).
## Configuration and environment
- **Validated env:** `frontend/src/env.ts` uses `@t3-oss/env-core` and `zod`, `clientPrefix: 'VITE_'`, `runtimeEnv: import.meta.env`, `emptyStringAsUndefined: true`. **Add new client env vars** to the `client` schema and use the `env` export; do not read `import.meta.env` ad hoc for validated keys.
- **`.env` files:** may exist for local dev — **do not commit secrets**; follow forbidden-files rules for assistants (never paste values into docs).
## Error handling
- **React context misuse:** custom hooks throw `new Error("...")` when context is missing — see `useMessageBranch` in `frontend/src/components/ai-elements/message.tsx`. **Use the same pattern** for required provider/context pairs.
- **No centralized API error boundary** was found in the sampled routes; add route-level or root-level error UI when async loaders and server functions grow.
- **No structured error handling** in `backend/main.py` yet; future FastAPI code should use HTTPException / exception handlers consistent with project norms once introduced.
## Logging
- Prefer **structured logging** when the backend API lands (avoid leaving `print` in request paths).
## Comments
- **High-value block comments** where non-obvious behavior is required (e.g. env library empty-string behavior in `frontend/src/env.ts`).
- **Section comments** in large components (e.g. branch behavior in `frontend/src/components/ai-elements/message.tsx`).
- **Not consistently used** on components; exported `type` aliases document props. Add TSDoc when public APIs (hooks, libraries) stabilize.
## Function design
- **Large composite components** exist (e.g. `frontend/src/components/ai-elements/message.tsx`). **Prefer extracting** subhooks or child components when adding behavior to keep files reviewable.
- **Extend HTML or primitive props** via `ComponentProps<"div">`, `HTMLAttributes<...>`, or primitive `Props` from `@base-ui/react`, then intersect with local fields — pattern used across message and button components.
- **Components:** return JSX; **utilities:** return merged class strings from `cn`.
## Module design
- **Named exports** for route objects (`export const Route = ...`) and UI building blocks (`export { Button, buttonVariants }` from `frontend/src/components/ui/button.tsx`).
- **`memo` + `displayName`** for expensive leaf components when appropriate — see `MessageResponse` in `frontend/src/components/ai-elements/message.tsx`.
- **No widespread `index.ts` barrels** observed under `frontend/src/components`; import from concrete paths (`#/components/ui/button.tsx`).
## Package management
- **Frontend:** **pnpm** — lockfile `frontend/pnpm-lock.yaml`; scripts in `frontend/package.json` (`pnpm dev`, `pnpm build`, `pnpm test`).
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

## System Overview
```text
```
## Component Responsibilities
| Component | Responsibility | File |
|-----------|----------------|------|
| Vite + TanStack Start | Dev server, production bundle, framework entry wiring | `frontend/vite.config.ts` |
| Router factory | Creates router with generated route tree, scroll/preload defaults, React Query integration | `frontend/src/router.tsx` |
| Generated route tree | Binds file routes to the router; regenerated by TanStack Router | `frontend/src/routeTree.gen.ts` |
| Root route | HTML shell, document head, global providers, devtools | `frontend/src/routes/__root.tsx` |
| Index route | Home page UI for `/` | `frontend/src/routes/index.tsx` |
| Query context | Supplies `QueryClient` for router context (SSR-aware integration) | `frontend/src/integrations/tanstack-query/root-provider.tsx` |
| Typed environment | Validates `import.meta.env` with Zod (`VITE_*`, optional server keys) | `frontend/src/env.ts` |
| Chat message UI | Renders AI/user messages with Streamdown + Vercel AI `UIMessage` types | `frontend/src/components/ai-elements/message.tsx` |
| shadcn-style UI | Reusable primitives (button, tooltip, etc.) | `frontend/src/components/ui/*.tsx` |
| Backend entry | Placeholder CLI-style `main` (not an HTTP server in tree) | `backend/main.py` |
## Pattern Overview
- Route modules export `Route` via `createFileRoute` / `createRootRouteWithContext`.
- `routeTree.gen.ts` is the single generated bridge between the filesystem and the router.
- Styling and tokens are centralized in `frontend/src/styles.css` (Tailwind + design tokens); product-wide visual rules live in repo-root `DESIGN.md`.
- No in-repo HTTP client or API layer connects `frontend/` to `backend/` yet.
## Layers
- Purpose: URL → React tree; optional loaders and server handlers (framework capability).
- Location: `frontend/src/routes/`
- Contains: `__root.tsx`, per-path `*.tsx` route files.
- Depends on: `@tanstack/react-router`, generated `frontend/src/routeTree.gen.ts`, router context types.
- Used by: TanStack Start runtime (via Vite plugin).
- Purpose: Document wrapper, meta, global CSS link, cross-route providers.
- Location: `frontend/src/routes/__root.tsx`
- Contains: `HeadContent`, `Scripts`, `TooltipProvider`, devtools.
- Depends on: `frontend/src/styles.css?url`, UI components under `frontend/src/components/ui/`.
- Used by: Every route as parent layout.
- Purpose: Screens and reusable widgets (including AI chat affordances).
- Location: `frontend/src/components/` (`ui/`, `ai-elements/`), route components in `frontend/src/routes/`.
- Contains: React components, Tailwind class composition, Streamdown pipelines in AI elements.
- Depends on: `#/*` path imports, `ai` types, `streamdown`, lucide icons.
- Used by: Route `component` exports.
- Purpose: Router-adjacent services (client state for server data).
- Location: `frontend/src/integrations/tanstack-query/`
- Contains: `getContext()` for `QueryClient`, devtools panel wiring.
- Depends on: `@tanstack/react-query`, `@tanstack/react-router-ssr-query`.
- Used by: `frontend/src/router.tsx`.
- Purpose: Build-time and typed runtime configuration.
- Location: `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/src/env.ts`
- Contains: Plugins, path aliases (`#/*`, `@/*`), env schema.
- Depends on: Vite, TanStack plugins, `@t3-oss/env-core`, Zod.
- Purpose: Intended API and persistence (FastAPI, SQLAlchemy, Alembic, psycopg per `pyproject.toml`).
- Location: `backend/`
- Contains: Stub `main` only in tracked source today.
- Depends on: Not wired to frontend.
## Data Flow
### Primary document request (SSR-capable Start app)
### Client-side navigation (SPA-style)
### Environment and configuration
- **URL state:** TanStack Router owns the active route and URL-derived state.
- **Server data cache:** `QueryClient` is created per `getContext()` and attached to the router for TanStack Query usage; no route currently defines `loader` or `useQuery` usage in tracked files.
## Key Abstractions
- Purpose: Declarative route definition (path, component, head, future loaders/server handlers).
- Examples: `frontend/src/routes/index.tsx`, `frontend/src/routes/__root.tsx`
- Pattern: `createFileRoute('/path')({ ... })` or `createRootRouteWithContext<MyRouterContext>()({ ... })`.
- Purpose: Type-safe injection of `QueryClient` into route options and hooks.
- Examples: `frontend/src/routes/__root.tsx` (interface), `frontend/src/router.tsx` (passed as `context`).
- Purpose: Stable absolute imports to `frontend/src/*` (mirrors `@/*` in `frontend/tsconfig.json`).
- Examples: `frontend/src/components/ai-elements/message.tsx` imports from `#/components/ui/...`.
- Purpose: Normalize assistant/user message rendering with markdown and embedded plugins.
- Examples: `frontend/src/components/ai-elements/message.tsx`
- Pattern: Presentational components + `Streamdown` with `@streamdown/*` plugins.
## Entry Points
- Location: Wired through `frontend/vite.config.ts` (`@tanstack/react-start/plugin/vite`); no additional `app.tsx` / `client.tsx` appears in the tracked tree—the framework owns bootstrap after build.
- Triggers: `pnpm dev` / `pnpm build` from `frontend/package.json`.
- Responsibilities: Bundle routes, SSR wiring, HMR in development.
- Location: `frontend/src/router.tsx` (`getRouter`).
- Triggers: Framework-internal import for Start.
- Responsibilities: Instantiate router, attach React Query integration, export type registration for `@tanstack/react-router`.
- Location: `backend/main.py`
- Triggers: `uv run` / `python` when executed as `__main__`.
- Responsibilities: Prints placeholder message only.
## Architectural Constraints
- **Generated files:** `frontend/src/routeTree.gen.ts` is overwritten by the TanStack Router codegen; never hand-edit.
- **Strict TypeScript:** `frontend/tsconfig.json` enables `strict`, `noUnusedLocals`, `noUnusedParameters`, and related checks—unused imports and dead code fail compilation.
- **Module syntax:** `verbatimModuleSyntax` and `allowImportingTsExtensions` affect how imports and `.ts` extensions are written—match existing files (e.g. `#/lib/utils.ts` in components).
- **Backend / frontend split:** No shared package, proxy, or OpenAPI client exists in-repo; integrating APIs requires explicit design (CORS, BFF, or same-origin server routes).
- **Global state:** `QueryClient` is created inside `getContext()` per router construction (not a long-lived singleton module)—acceptable for Start’s lifecycle; be deliberate if sharing across tests or custom servers.
## Anti-Patterns
### Editing `routeTree.gen.ts`
### Implementing HTTP in `backend/main.py` without FastAPI wiring
### Diverging UI from `DESIGN.md`
## Error Handling
- Prefer route-level `errorComponent` / boundaries when adding real data paths (TanStack Router capability—follow official docs when introduced).
- Backend: not applicable until FastAPI handlers exist.
## Cross-Cutting Concerns
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
