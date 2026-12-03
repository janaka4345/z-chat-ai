# Coding Standards

Judgement-call standards for writing and reviewing code in `z-chat-ai`. Mechanical checks (TypeScript strictness, `verbatimModuleSyntax`, explicit `.ts`/`.tsx` extensions) are enforced by tooling; this document covers architectural and stylistic choices.

## Design System Alignment

- **`DESIGN.md` is the source of truth.** Flag any UI change whose typography, color tokens, spacing, motion, composer, or avatars diverge from `DESIGN.md` without explicit user approval.
- **Styling & variants:** Compose Tailwind utilities with `cn()` (`#/lib/utils.ts`) and define component variants with `class-variance-authority` (`cva`), matching `frontend/src/components/ui/button.tsx`.
- **Primitives:** Use Base UI (`@base-ui/react`) + shadcn `base-nova` patterns and Lucide icons.

## Module Boundaries & Imports

- **Frontend path alias:** Prefer `#/*` over `@/*` or deep relative `../` chains for cross-directory imports within `frontend/src/`. Use relative imports only for same-folder or router glue (e.g., `./routeTree.gen`).
- **No barrel files:** Import from concrete paths (`#/components/ui/button.tsx`), not `index.ts` re-export barrels.
- **Backend layout:** Keep the FastAPI ASGI app structured under `backend/app/`. Do not grow `backend/main.py` ad hoc.
- **LLM routing:** Route OpenAI calls (`langchain-openai`) through `deepagents` so swapping providers later stays bounded.
- **Env validation:** Read validated env from `frontend/src/env.ts` (never `import.meta.env` ad hoc for validated keys, and never `VITE_`-prefix server secrets). Mirror this Zod-style validation on the Python side.

## React Component Extraction & Patterns

- **Extract before files bloat:** When adding behavior to large composite components (e.g., `frontend/src/components/ai-elements/message.tsx`), extract subhooks or child components rather than nesting more logic inline.
- **Props typing:** Extend HTML or Base UI primitive props (`ComponentProps<"div">`, `HTMLAttributes<...>`, or primitive `Props`) intersected with local fields, and export `<Name>Props` type aliases.
- **Expensive leaves:** Wrap heavy leaf components in `memo` with an explicit `displayName` (e.g., `MessageResponse` with `Streamdown` and `@streamdown/*` plugins).
- **Named exports:** Use named exports for route objects (`export const Route = ...`) and UI building blocks (`export { Button, buttonVariants }`).

## Error Handling & Logging

- **React context:** Custom context hooks must throw `new Error("...")` when used outside their provider (e.g., `useMessageBranch`).
- **Route boundaries:** Add route-level `errorComponent` / error boundaries when introducing async loaders or server functions.
- **Backend:** Use FastAPI `HTTPException` / structured exception handlers and structured logging — never leave `print()` in request paths.
- **Ownership checks:** Enforce per-request server-side ownership checks on every endpoint, even with single-user v1 identity.

## Tests & Verification

- Co-locate Vitest tests under `frontend/src/` and use `pytest` + `httpx` for backend golden-path and edge-contract tests.
