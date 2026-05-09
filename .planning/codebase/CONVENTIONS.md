# Coding Conventions

**Analysis Date:** 2026-05-10

## Repository layout

**Primary application code:**

- **Frontend (TypeScript / React):** `frontend/src/` — TanStack Start, Vite, Tailwind v4.
- **Backend (Python):** `backend/` — `pyproject.toml` declares FastAPI, SQLAlchemy, Alembic, etc.; runnable entry today is a minimal script in `backend/main.py` (not yet structured as a package or API layer).

When documenting or changing behavior, specify which subtree applies.

## Naming patterns

**Files (frontend):**

- **Routes (file-based):** `frontend/src/routes/` — use `createFileRoute` per path; root layout in `frontend/src/routes/__root.tsx`; home route in `frontend/src/routes/index.tsx`.
- **Generated router tree:** `frontend/src/routeTree.gen.ts` — do not edit by hand; treat as generated (VS Code marks it readonly in `frontend/.vscode/settings.json`).
- **UI primitives:** `frontend/src/components/ui/*.tsx` — kebab-case filenames (`button.tsx`, `button-group.tsx`), PascalCase component names (`Button`, `ButtonGroup`).
- **Feature / AI UI:** `frontend/src/components/ai-elements/*.tsx` — same PascalCase export pattern.

**Files (backend):**

- **Entry script:** `backend/main.py` — module-level `main()` + `if __name__ == "__main__":` guard is the current pattern.

**Functions:**

- **Frontend:** Use `camelCase` for functions and hooks (`getRouter`, `getContext`, `cn`).
- **Backend:** Use `snake_case` for Python functions (`main`).

**Variables / props:**

- **Frontend:** `camelCase` for locals and props; destructure with rest spread for HTML/component props (`...props` on primitives).

**Types:**

- **Exported prop types:** `PascalCase` + `Props` suffix, e.g. `MessageProps`, `MessageContentProps` in `frontend/src/components/ai-elements/message.tsx`.
- **Router context:** interface on the root route, e.g. `MyRouterContext` in `frontend/src/routes/__root.tsx`.
- **Type-only imports:** use `import type { ... }` where values are not needed (see `frontend/src/routes/__root.tsx`, `frontend/src/router.tsx`).

## Code style

**Formatting:**

- **No committed ESLint, Prettier, or Biome config** was found at the repo root or under `frontend/`. Enforce consistency via editor defaults or add a formatter config later.
- **Quote style is mixed** in the codebase (single quotes in `frontend/src/routes/__root.tsx` and `frontend/src/router.tsx`; double quotes in `frontend/src/components/ui/button.tsx`, `frontend/src/lib/utils.ts`, and `frontend/src/components/ai-elements/message.tsx`). **Prefer aligning new code with the file you are editing** until a formatter is adopted.

**Linting / typecheck:**

- **TypeScript strictness** is defined in `frontend/tsconfig.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports`, `verbatimModuleSyntax: true`, `allowImportingTsExtensions: true`, `noEmit: true`.
- **Use `import type`** for type-only imports to satisfy `verbatimModuleSyntax`.
- **Use explicit `.ts` / `.tsx` extensions** in import specifiers where the project already does (e.g. `import { cn } from "#/lib/utils.ts"` in `frontend/src/components/ui/button.tsx`) — required with the current TS bundler settings.

## Import organization

**Order (observed in larger modules, e.g. `frontend/src/components/ai-elements/message.tsx`):**

1. **Directive** (if any): `"use client";` when present.
2. **Local / alias imports** (`#/...`) for app components and utilities.
3. **Third-party packages** (`@streamdown/...`, `ai`, `lucide-react`, `streamdown`).
4. **`import type`** from `react` or other modules.
5. **Value imports** from `react` (`createContext`, hooks, etc.).

**Path aliases (frontend):**

- **`#/*`** — primary alias to `./src/*` (see `frontend/package.json` `imports` and `frontend/tsconfig.json` `paths`).
- **`@/*`** — duplicate mapping to `./src/*` in `frontend/tsconfig.json` (shadcn `components.json` documents `#/...` aliases). **Prefer `#/` for new internal imports** to match existing shadcn-style paths in `frontend/src/components/`.

**External vs relative:**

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

**Frontend:**

- **React context misuse:** custom hooks throw `new Error("...")` when context is missing — see `useMessageBranch` in `frontend/src/components/ai-elements/message.tsx`. **Use the same pattern** for required provider/context pairs.
- **No centralized API error boundary** was found in the sampled routes; add route-level or root-level error UI when async loaders and server functions grow.

**Backend:**

- **No structured error handling** in `backend/main.py` yet; future FastAPI code should use HTTPException / exception handlers consistent with project norms once introduced.

## Logging

**Framework:** Not standardized — `backend/main.py` uses `print` only. **Frontend:** no shared logger; rely on devtools during development.

**Patterns:**

- Prefer **structured logging** when the backend API lands (avoid leaving `print` in request paths).

## Comments

**When to comment:**

- **High-value block comments** where non-obvious behavior is required (e.g. env library empty-string behavior in `frontend/src/env.ts`).
- **Section comments** in large components (e.g. branch behavior in `frontend/src/components/ai-elements/message.tsx`).

**JSDoc / TSDoc:**

- **Not consistently used** on components; exported `type` aliases document props. Add TSDoc when public APIs (hooks, libraries) stabilize.

## Function design

**Size:**

- **Large composite components** exist (e.g. `frontend/src/components/ai-elements/message.tsx`). **Prefer extracting** subhooks or child components when adding behavior to keep files reviewable.

**Parameters:**

- **Extend HTML or primitive props** via `ComponentProps<"div">`, `HTMLAttributes<...>`, or primitive `Props` from `@base-ui/react`, then intersect with local fields — pattern used across message and button components.

**Return values:**

- **Components:** return JSX; **utilities:** return merged class strings from `cn`.

## Module design

**Exports:**

- **Named exports** for route objects (`export const Route = ...`) and UI building blocks (`export { Button, buttonVariants }` from `frontend/src/components/ui/button.tsx`).
- **`memo` + `displayName`** for expensive leaf components when appropriate — see `MessageResponse` in `frontend/src/components/ai-elements/message.tsx`.

**Barrel files:**

- **No widespread `index.ts` barrels** observed under `frontend/src/components`; import from concrete paths (`#/components/ui/button.tsx`).

## Package management

- **Frontend:** **pnpm** — lockfile `frontend/pnpm-lock.yaml`; scripts in `frontend/package.json` (`pnpm dev`, `pnpm build`, `pnpm test`).

---

*Convention analysis: 2026-05-10*
