# Codebase Structure

**Analysis Date:** 2026-05-10

## Directory Layout

```text
z-chat-ai/
├── frontend/                 # TanStack Start + React + Vite app
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── components.json       # shadcn / path aliases
│   ├── public/               # Static assets (manifest, robots)
│   └── src/
│       ├── router.tsx
│       ├── routeTree.gen.ts  # Generated — do not edit
│       ├── env.ts
│       ├── styles.css
│       ├── routes/           # File-based routes
│       ├── components/
│       │   ├── ui/           # shadcn-style primitives
│       │   └── ai-elements/  # Chat / AI presentation
│       ├── lib/
│       └── integrations/
│           └── tanstack-query/
├── backend/                  # Python (uv) — dependencies declared, app stub
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── .python-version
│   ├── .env.example          # Exists — do not commit secrets
│   └── main.py
├── .cursor/                  # Cursor rules, GSD skills, get-shit-done tooling
├── .planning/                # Planning outputs (e.g. codebase maps)
├── ref_docs/                 # Reference HTML (e.g. chat threads mockup)
├── DESIGN.md                 # Design system (UI work must align)
├── CLAUDE.md / AGENTS.md     # Assistant / agent guidance for this repo
└── design-consultation-preview.html
```

## Directory Purposes

**`frontend/`:**
- Purpose: Primary user-facing application (TanStack Start).
- Contains: TypeScript/React source, Vite config, Tailwind styles, pnpm lockfile.
- Key files: `frontend/vite.config.ts`, `frontend/src/router.tsx`, `frontend/src/routes/__root.tsx`, `frontend/package.json`.

**`frontend/src/routes/`:**
- Purpose: TanStack Router file routes; each file maps to URL segments.
- Contains: `__root.tsx` (layout shell), `index.tsx` (`/` route), future nested routes as new files.
- Key files: `frontend/src/routes/__root.tsx`, `frontend/src/routes/index.tsx`.

**`frontend/src/components/`:**
- Purpose: Reusable UI; split between generic primitives and AI-specific building blocks.
- Contains: `ui/*.tsx`, `ai-elements/message.tsx`.
- Key files: `frontend/src/components/ai-elements/message.tsx`, `frontend/src/components/ui/button.tsx`.

**`frontend/src/lib/`:**
- Purpose: Shared non-UI helpers (e.g. `cn` for class names).
- Contains: `frontend/src/lib/utils.ts`.

**`frontend/src/integrations/`:**
- Purpose: Third-party library wiring isolated from routes.
- Contains: TanStack Query provider stub + devtools.
- Key files: `frontend/src/integrations/tanstack-query/root-provider.tsx`, `frontend/src/integrations/tanstack-query/devtools.tsx`.

**`backend/`:**
- Purpose: Intended Python API and persistence layer (per `pyproject.toml`).
- Contains: Lockfile, dependency manifest, stub `main.py`.
- Key files: `backend/pyproject.toml`, `backend/main.py`.

**`.cursor/`:**
- Purpose: Editor-integrated workflows (GSD skills, agents, get-shit-done scripts).
- Contains: Large template and workflow surface; not imported by `frontend/` at runtime.

**`.planning/`:**
- Purpose: Generated or curated planning artifacts for GSD commands.
- Contains: `codebase/*.md` maps consumed by plan/execute workflows.

**`ref_docs/`:**
- Purpose: Static reference material outside the app bundle.
- Contains: e.g. `ref_docs/chat-threads.html`.

## Key File Locations

**Entry Points:**
- `frontend/vite.config.ts`: Vite + TanStack Start + React + Tailwind plugin pipeline.
- `frontend/src/router.tsx`: `getRouter()` — application router construction.
- `backend/main.py`: Python `__main__` stub (not an ASGI server entry in current tree).

**Configuration:**
- `frontend/tsconfig.json`: Path aliases `#/*` and `@/*` → `./src/*`.
- `frontend/components.json`: shadcn style (`base-nova`), Tailwind entry `src/styles.css`, import aliases for generators.
- `frontend/package.json`: Scripts (`dev`, `build`, `preview`, `test`) and dependency versions.
- `backend/pyproject.toml`: Python version floor and runtime libraries.

**Core Logic:**
- `frontend/src/routes/index.tsx`: Current home route component.
- `frontend/src/components/ai-elements/message.tsx`: Rich message rendering pipeline.

**Testing:**
- No `*.test.ts` / `*.spec.ts` files detected under `frontend/src/` in the current tree; `frontend/package.json` defines `pnpm test` (Vitest).

## Naming Conventions

**Files:**
- Routes: `__root.tsx` for root layout; `index.tsx` for `/`; additional routes typically mirror URL segments (TanStack Router convention).
- Components: `PascalCase.tsx` for React components (`message.tsx` exports PascalCase symbols—file is kebab-aligned with shadcn element naming).
- Generated: `routeTree.gen.ts` suffix `.gen.ts`.

**Directories:**
- `components/ui/`: lowercase shadcn-style folder for primitives.
- `components/ai-elements/`: kebab-case feature grouping.
- `integrations/<name>/`: integration package name (kebab).

## Where to Add New Code

**New Feature (UI-first):**
- Primary code: `frontend/src/routes/<segment>.tsx` for a new URL, or nested folders for layout groups per TanStack Router file routing rules.
- Shared widgets: `frontend/src/components/` (prefer `ui/` only for design-system primitives).

**New Component / Module:**
- Implementation: `frontend/src/components/<feature>/` for feature-specific composites; `frontend/src/components/ui/` for shadcn additions (use `pnpm dlx shadcn@latest add …` per `frontend/README.md`).

**Utilities:**
- Shared helpers: `frontend/src/lib/`.

**Environment variables:**
- Schema and exports: extend `frontend/src/env.ts` (preserve `VITE_` prefix rules for client).

**Backend API (when building out):**
- Implementation: introduce modules under `backend/` (e.g. `backend/app/` pattern is conventional) rather than growing `backend/main.py` ad hoc; align with FastAPI / SQLAlchemy layout before adding migrations (`alembic` is already a dependency).

**Tests:**
- Co-locate or mirror under `frontend/src/` following Vitest defaults once added; configure in `vite.config.ts` or a dedicated `vitest.config` if split later.

## Special Directories

**`frontend/src/routeTree.gen.ts`:**
- Purpose: Generated route tree and type registrations for TanStack Router / Start.
- Generated: Yes (TanStack Router plugin).
- Committed: Yes (present in repo).

**`.cursor/get-shit-done/` and `.cursor/skills/`:**
- Purpose: Command templates and skill definitions for planning automation.
- Generated: Mixed (some generated manifests may appear).
- Committed: Typically yes for team use; distinct from application deploy artifacts.

---

*Structure analysis: 2026-05-10*
