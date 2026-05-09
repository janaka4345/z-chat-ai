# Codebase Concerns

**Analysis Date:** 2026-05-10

## Tech Debt

**Backend vs declared stack:**
- Issue: `backend/pyproject.toml` declares FastAPI, SQLAlchemy, Alembic, psycopg, and deepagents, but `backend/main.py` is a placeholder (`print("Hello from backend!")`) with no HTTP app, models, or migrations wired.
- Files: `backend/main.py`, `backend/pyproject.toml`
- Impact: Install surface and mental model suggest a production API; newcomers assume endpoints and persistence exist. Dependency upgrades run without exercising real code paths.
- Fix approach: Replace the stub with an ASGI entry (`fastapi.FastAPI`), minimal health route, and align `README.md` with actual scope; trim unused deps until features land.

**TanStack Query provider scaffold:**
- Issue: Default export `TanstackQueryProvider` in `frontend/src/integrations/tanstack-query/root-provider.tsx` is an empty component (`export default function TanstackQueryProvider() {}`). `QueryClient` is created in `getContext()` for SSR router integration, but there is no `QueryClientProvider` wrapping the tree in application code reviewed.
- Files: `frontend/src/integrations/tanstack-query/root-provider.tsx`, `frontend/src/router.tsx`
- Impact: Any future route-level `useQuery` without a matching provider pattern risks runtime errors or split client instances. The integration pattern is incomplete relative to TanStack Start + React Query expectations.
- Fix approach: Implement a real provider that wraps `children` with `QueryClientProvider` from `@tanstack/react-query`, reuse the same `QueryClient` instance from router context, and remove the unused `TanstackQueryProvider` import in `frontend/src/router.tsx` if it remains unused.

**Router-generated typings:**
- Issue: `frontend/src/routeTree.gen.ts` disables lint and TypeScript (`@ts-nocheck`, `eslint-disable`) and uses `as any` on the index route registration.
- Files: `frontend/src/routeTree.gen.ts`
- Impact: Expected for generated files but weakens type safety at the route boundary; regressions in route config may not surface at compile time beyond this file.
- Fix approach: Keep file excluded from manual edits; rely on TanStack Router codegen upgrades; do not copy `as any` patterns into hand-written routes.

**Starter metadata in production shell:**
- Issue: Root route head still uses default starter title `"TanStack Start Starter"` and home route copy references the starter template.
- Files: `frontend/src/routes/__root.tsx`, `frontend/src/routes/index.tsx`
- Impact: Wrong branding and SEO until replaced; signals alpha scaffold state to users.
- Fix approach: Bind `env.VITE_APP_TITLE` (or product name) into meta title and replace index copy per product spec.

**Documentation placeholders:**
- Issue: `backend/README.md` is empty; engineering artifacts describe planned behavior not yet reflected in code.
- Files: `backend/README.md`, `ENG-REVIEW.md`, `CEO-REVIEW.md`
- Impact: Onboarding relies on external docs; risk of implementing against stale assumptions without a single source of truth in-repo.
- Fix approach: Document current runnable commands and intentional gaps in `backend/README.md`; link to `.planning` or top-level review docs from `frontend/README.md`.

## Known Bugs

**Message branch state sync:**
- Issue: `MessageBranchContent` in `frontend/src/components/ai-elements/message.tsx` uses `useEffect` to call `setBranches` when `branches.length !== childrenArray.length` only. If children identities change at constant length, `branches` state may not refresh; keys rely on `branch.key` from React elements which can be unstable if callers omit keys.
- Files: `frontend/src/components/ai-elements/message.tsx`
- Trigger: Reorder or replace branch children without length change, or render branches without explicit `key`.
- Workaround: Force remount via parent `key` or always vary `children` length when replacing branches.

**Nested tooltip providers:**
- Issue: `MessageAction` wraps tooltip actions in a nested `TooltipProvider` while `RootDocument` in `frontend/src/routes/__root.tsx` already wraps the app in `TooltipProvider`.
- Files: `frontend/src/components/ai-elements/message.tsx`, `frontend/src/routes/__root.tsx`
- Trigger: Many message actions on screen.
- Workaround: None required for correctness; consider removing inner provider to reduce duplication and portal subtree size.

## Security Considerations

**Ownership and auth (planned vs implemented):**
- Risk: `CEO-REVIEW.md` requires per-request server-side ownership checks for branch/thread operations; `backend/main.py` implements no API or auth layer.
- Files: `backend/main.py`, `CEO-REVIEW.md`
- Current mitigation: None in executable backend code.
- Recommendations: When adding FastAPI routes, enforce authz at handler boundary (session or token), never trust client-only checks, and add contract tests called out in `ENG-REVIEW.md`.

**Markdown and diagram rendering:**
- Risk: `MessageResponse` uses `Streamdown` with `mermaid` and other plugins (`frontend/src/components/ai-elements/message.tsx`). Untrusted or model-generated markdown that renders diagrams or rich HTML historically increases XSS surface if sanitization is incomplete.
- Files: `frontend/src/components/ai-elements/message.tsx`
- Current mitigation: Relies on library defaults; no repo-local sanitization policy file detected.
- Recommendations: Document trust model (assistant-only vs user markdown), verify Streamdown sanitization defaults against threat model, and add CSP headers at deploy layer when SSR/hosting is configured.

**Environment and secrets:**
- Risk: Production configuration will require secrets (DB URLs, LLM keys). A `.env.example` exists under `backend/` (presence only; contents not audited here per forbidden-file rules for env material).
- Files: `backend/` (env template present)
- Current mitigation: `frontend/src/env.ts` uses `@t3-oss/env-core` with Zod for `import.meta.env` — good pattern for client-visible vars.
- Recommendations: Keep secrets server-only; never prefix secrets with `VITE_`; use server runtime env validation mirroring `frontend/src/env.ts` on the Python side when the API lands.

## Performance Bottlenecks

**Canvas and graph scale (forward-looking):**
- Problem: Product design targets high branch counts with virtualization (`CEO-REVIEW.md`); no canvas or graph rendering code exists in `frontend/src` yet.
- Files: `CEO-REVIEW.md`, `ENG-REVIEW.md` (planning); implementation not present under `frontend/src/`
- Cause: Pre-feature scaffold.
- Improvement path: Implement viewport virtualization and collapse policy before stressing layout algorithms; add the synthetic branch-density harness described in `TODOS.md`.

**Google Fonts blocking:**
- Problem: `frontend/src/styles.css` loads Fraunces and Manrope from `fonts.googleapis.com` via `@import`.
- Files: `frontend/src/styles.css`
- Cause: Third-party CSS request on critical path.
- Improvement path: Self-host subsets per `DESIGN.md` production note, or use `font-display: swap` with minimal subsets and preload.

## Fragile Areas

**Duplicate CSS imports:**
- Files: `frontend/src/styles.css` (lines 5–7 import `tw-animate-css` twice with different quote styles)
- Why fragile: Duplicate imports can confuse bundler ordering and inflate CSS unexpectedly.
- Safe modification: Remove one `@import 'tw-animate-css';` line and verify build output.
- Test coverage: No automated style regression tests detected.

**Dependency versions pinned as `latest`:**
- Files: `frontend/package.json` (`@tanstack/react-query`, `@tanstack/react-router`, `@tanstack/react-start`, and several `@tanstack/*` and devtools packages)
- Why fragile: Non-reproducible installs across time; CI and local builds can diverge silently.
- Safe modification: Pin semver ranges or exact versions and regenerate `pnpm-lock.yaml` in a controlled upgrade workflow.
- Test coverage: Not applicable; supply-chain and CI stability concern.

**MessageResponse memo comparator:**
- Files: `frontend/src/components/ai-elements/message.tsx` (`MessageResponse` `memo` compares `children` and `isAnimating` only)
- Why fragile: Other prop changes may not trigger re-render, causing stale UI if callers extend props.
- Safe modification: Expand comparison or document that only `children` / `isAnimating` are supported dynamic props.

## Scaling Limits

**No persistence or queue implementation:**
- Current capacity: Zero persisted threads/branches in shipped code paths.
- Limit: Any multi-user or resume-session requirement blocks on unbuilt backend graph model and storage.
- Scaling path: Implement normalized graph tables and services per `CEO-REVIEW.md` and `ENG-REVIEW.md` workstream table.

## Dependencies at Risk

**Heavy Python stack on minimal code:**
- Risk: SQLAlchemy, Alembic, psycopg, FastAPI, and deepagents ship in lockfile without corresponding usage in `backend/main.py`.
- Impact: Larger container images, slower `uv sync`, and security surface for unused native wheels.
- Migration plan: Add features that justify each dep, or remove until needed.

**React 19 + TanStack `latest`:**
- Risk: Bleeding-edge combination may introduce subtle SSR/hydration issues as packages move.
- Impact: Hard-to-reproduce production bugs after dependency refresh.
- Migration plan: Pin versions; add smoke E2E once core flows exist.

## Missing Critical Features

**Product core not in repo code:**
- Problem: Branch/fork/merge canvas, auth, merge queue, summarization, and API described in `CEO-REVIEW.md` / `ENG-REVIEW.md` are not implemented under `frontend/src` or `backend/` beyond UI primitives and a placeholder backend.
- Blocks: Private alpha, contract tests, and operational runbooks in `TODOS.md` cannot attach to real signals yet.

**Deferred operational artifacts (tracked):**
- Problem: `TODOS.md` lists merge-queue incident runbook, synthetic load harness, and admin merge-event replay tool — all unstarted in codebase terms.
- Blocks: Operational readiness for merge failures and incident response.

## Test Coverage Gaps

**No automated tests present:**
- What's not tested: Entire `frontend` and `backend` behavior — `vitest` is configured in `frontend/package.json` (`"test": "vitest run"`) but no `*.test.*` / `*.spec.*` files exist under the workspace application trees.
- Files: `frontend/package.json`; absence of tests alongside `frontend/src/**/*.tsx`
- Risk: Regressions in routing, message UI, and future API clients go undetected; aligns with `ENG-REVIEW.md` residual risk on interaction-level E2E coverage.
- Priority: High for anything touching merge integrity, auth, and summarization fallbacks.

**Golden-path strategy not yet executable:**
- What's not tested: Planned golden-path and edge-contract tests from `ENG-REVIEW.md` cannot run until features and harness land.
- Files: `ENG-REVIEW.md`
- Risk: Plan-level coverage diagram shows explicit `[GAP]` markers for concurrency, retries, and stale-client behavior.
- Priority: High once backend branch/merge endpoints exist.

## Design system drift

**Token and font stack vs `DESIGN.md`:**
- Issue: `frontend/src/styles.css` uses shadcn default tokens (e.g. purple-leaning `primary` in OKLCH) and `--font-sans: Plus Jakarta Sans`, while also importing Inter via `@fontsource-variable/inter` and Google Fonts for Fraunces/Manrope. `DESIGN.md` specifies teal accent, Manrope body, Fraunces display, and retiring Inter as default sans.
- Files: `frontend/src/styles.css`, `DESIGN.md`
- Impact: Visual output does not match the locked design contract; future UI work may ship inconsistent branding.
- Fix approach: Reconcile CSS variables with `DESIGN.md` color table and typography roles; remove Inter from default stack when Manrope is wired globally per design log.

---

*Concerns audit: 2026-05-10*
