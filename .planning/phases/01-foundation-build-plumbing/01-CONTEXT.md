# Phase 1: Foundation & Build Plumbing - Context

**Gathered:** 2026-05-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 1 delivers a **clean local baseline** aligned with the locked design contract and engineering requirements: `DESIGN.md`-correct tokens/fonts on the frontend (including a visible layout skeleton on `/`), a packaged FastAPI ASGI app under `backend/app/` with `GET /healthz`, Postgres reachable via root `docker-compose.yml`, `langchain-openai` on the lockfile with import-from-app succeeding, Pydantic-backed settings validated at startup, at least one real automated test on frontend and backend, and root `README.md` documenting bring-up.

Out of scope for Phase 1: real thread/branch APIs, streaming, canvas virtualization, CI/CD, production compose, OAuth, and any feature beyond FOUND-01–FOUND-08 / roadmap success criteria for this phase.

</domain>

<decisions>
## Implementation Decisions

### Phase 1 frontend shell depth
- **D-01:** The `/` route ships a **visible three-region placeholder shell** labeled per `DESIGN.md` IA (History rail · Canvas · Transcript), using the locked type stack and teal accent — **static wireframe only** (no branch topology, no virtualization, no API wiring). This satisfies ROADMAP success criterion 1 (“layout skeleton”) while keeping canvas behavior for Phase 5.
- **D-02:** **FOUND-01** is not optional: global tokens, fonts, and CSS import hygiene in `frontend/src/styles.css` must be reconciled to `DESIGN.md` in the same phase as the skeleton (no “tokens only” path that skips the skeleton).

### Docker Compose & Postgres
- **D-03:** Root `docker-compose.yml` runs **Postgres only** in Phase 1 — no auxiliary dev services (e.g. pgAdmin, Redis) unless a later phase requires them.
- **D-04:** Use a **named Docker volume** for database persistence (e.g. `zchat_pgdata` or `z-chat-ai-pgdata` — exact name left to implementer; document in README). Publish **5432** by default; if port collision is a concern on developer machines, support an **optional host port override** via compose variable documented in `.env.example` / README.
- **D-05:** Pin a **specific major Postgres image tag** (e.g. `postgres:16`) in compose; document the pin in README for reproducibility.

### Backend env & startup strictness
- **D-06:** **Fail fast at startup** if `DATABASE_URL` is missing or invalid (Pydantic validation). Startup must perform a **successful DB ping** and log success before serving traffic — consistent with ROADMAP success criterion 3.
- **D-07:** Require a **server secret** env for settings (name e.g. `APP_SECRET` or `SECRET_KEY` — mirror naming chosen in Pydantic settings module) so later session/crypto patterns do not require renaming; document in `backend/.env.example`.
- **D-08:** **`OPENAI_API_KEY` is optional in Phase 1** — must appear in `backend/.env.example` and settings schema, but absence does not block boot if no code path calls the LLM yet. If unset, log a single clear **warning** at startup that chat/streaming will not work until set. Importing `langchain_openai` from `backend/app/` must still succeed per success criterion 5 (no network call required for that check).

### Docs & discoverability
- **D-09:** **`README.md` at repo root is canonical** for first-time bring-up: `pnpm dev`, `uv run …` / uvicorn command for the API, `docker compose` for Postgres, and where `.env` files live (FOUND-08).
- **D-10:** Maintain a **minimal `backend/README.md`** for Python-specific workflows (e.g. `uv sync`, `uv run pytest`, package layout under `app/`) so contributors do not overload the root README — **duplicate the one-line uvicorn entrypoint in root** as the authoritative “run API” command.

### Claude's Discretion
- **D-11:** Exact Docker volume name, compose service name (`postgres` vs `db`), and Postgres patch-level pin within major 16 — implementer choice within D-04/D-05 constraints.
- **D-12:** Exact placeholder shell implementation (CSS grid vs flex, placeholder copy) as long as three regions are visually obvious and match `DESIGN.md` typography/colors.

### Folded Todos

_(None — `todo.match-phase` returned no matches.)_

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product & design locks
- `DESIGN.md` — Pass 7 visual contract: tokens, fonts (Manrope / Fraunces / IBM Plex Mono), teal accent, responsive shell ASCII, motion constraints.
- `CEO-REVIEW.md` — Locked scope, services split, merge/streaming posture at product level.
- `ENG-REVIEW.md` — Engineering lanes, gap matrix, golden-path / testing expectations.

### Planning traceability
- `.planning/ROADMAP.md` — Phase 1 goal, success criteria, requirement IDs.
- `.planning/REQUIREMENTS.md` — FOUND-01 through FOUND-08 acceptance text.
- `.planning/PROJECT.md` — Strategic context, constraints, codebase reality notes.

### Codebase intelligence
- `.planning/codebase/STACK.md` — Versions and dependency intent.
- `.planning/codebase/ARCHITECTURE.md` — Where router, env, and backend entry fit today vs target.
- `.planning/codebase/CONVENTIONS.md` — Import aliases, file naming, TS/Python conventions.

### Implementation anchors
- `frontend/src/env.ts` — Frontend validated env pattern to mirror on Python side later.
- `frontend/src/router.tsx` — `getContext()` / QueryClient construction site for FOUND-02.
- `frontend/src/integrations/tanstack-query/root-provider.tsx` — Stub provider to replace per FOUND-02.
- `backend/pyproject.toml` — Declared dependencies; add `langchain-openai` per FOUND-04.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`frontend/src/router.tsx` + `getContext()`** — Single place to attach a real `QueryClient` for TanStack Start SSR context (FOUND-02).
- **`frontend/src/env.ts`** — Zod + `@t3-oss/env-core` pattern is the reference for “fail fast on bad config” parity on the backend (FOUND-05 alignment conceptually).
- **`frontend/src/components/ui/*` + `#/lib/utils.ts`** — shadcn-style primitives for building the skeleton without new design-system divergence.

### Established Patterns
- **Explicit `.ts`/`.tsx` import extensions** and `import type` — must be preserved in new frontend files per `frontend/tsconfig.json` / CONVENTIONS.
- **Backend today** — `backend/main.py` print stub; Phase 1 replaces with `backend/app` package + ASGI app per ARCHITECTURE anti-pattern guidance.

### Integration Points
- **`frontend/src/routes/__root.tsx`** — Global providers (QueryClientProvider lands here or adjacent integration module).
- **`frontend/src/routes/index.tsx`** — Home route where the Phase 1 layout skeleton is implemented.
- **Lifespan / startup hooks in FastAPI** — Natural place for DB ping and optional OpenAI-key warning logging.

</code_context>

<specifics>
## Specific Ideas

Interactive discuss prompts for the four selected gray areas were skipped; decisions **D-01–D-12** above are **inferred from locked text** in `.planning/ROADMAP.md` (especially success criterion 1: “layout skeleton”), `.planning/REQUIREMENTS.md` (FOUND-*), and `.planning/PROJECT.md`. If any decision conflicts with your intent, edit this file before `/gsd-plan-phase 1`.

</specifics>

<deferred>
## Deferred Ideas

- **Auxiliary compose services** (pgAdmin, Redis, Mailhog, etc.) — defer unless a phase explicitly needs them.
- **CI / GitHub Actions** — not a Phase 1 FOUND requirement; lands in later observability/release work per roadmap direction.
- **Production compose / Dockerfiles** — Phase 6 scope; Phase 1 only Postgres for local dev.

### Reviewed Todos (not folded)

_(None.)_

</deferred>

---

*Phase: 1-Foundation & Build Plumbing*
*Context gathered: 2026-05-10*
