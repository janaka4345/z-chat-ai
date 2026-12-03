# AGENTS.md

Project guidance for AI assistants working in `z-chat-ai` (Branching Chat Canvas).

## Navigation

- **Design system:** `DESIGN.md` — read before any visual or UI decision; UI must match the locked Pass 7 contract.
- **Coding standards:** `CODING_STANDARDS.md` — judgement-call standards for code review and implementation.
- **Issue tracker:** `docs/agents/issue-tracker.md` (local markdown issues/specs under `.scratch/`).
- **Triage labels:** `docs/agents/triage-labels.md` (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`).
- **Domain docs:** `docs/agents/domain.md` (`GLOSSARY.md` and `docs/adr/` at repo root).

## Non-Obvious Project Constraints

- **Auth (v1):** Single-user / dev-only, but per-request server-side ownership checks must exist on every endpoint so the OAuth-later swap is mechanical.
- **LLM provider:** OpenAI only for v1 (`langchain-openai`), routed through `deepagents` so swapping later is bounded.
- **Database:** Local Postgres in Docker only — no SQLite fallback path. Use SQLAlchemy 2.0 + Alembic migrations in repo.
- **Frontend:** TanStack Router (SPA) + React 19 + Tailwind v4 + shadcn `base-nova`. Use `#/*` alias, explicit `.ts`/`.tsx` extensions, and `import type` (`verbatimModuleSyntax`). **Never edit `frontend/src/routeTree.gen.ts`** (auto-generated).
- **Backend:** FastAPI + SQLAlchemy 2.0 + Alembic + psycopg + `deepagents` under `backend/app/` (do not grow `backend/main.py` ad hoc).
- **Streaming + fork lock:** Forks are disallowed while a stream is active; UI must surface this clearly.
- **Merge model:** Append-only merge block in parent thread; merges go through a durable queue + retry worker + DLQ, idempotent on a merge event key.
- **Performance:** Viewport virtualization + depth-based collapse must land before exercising high branch counts (30 / 100 / 300 branch ladder in `TODOS.md`).
- **Security:** Never `VITE_`-prefix server secrets. Mirror `frontend/src/env.ts` validation on the Python side.
- **Locked decisions:** Existing CEO/Eng/Design decisions are locked — re-opening requires explicit `/gsd-progress` discussion, not silent drift.
