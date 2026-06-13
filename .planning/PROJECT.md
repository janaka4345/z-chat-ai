# z-chat-ai — Branching Chat Canvas

## What This Is

A web app that turns linear AI chat into a navigable branch topology on an infinite canvas. Each branch renders as a **full chat window inside a canvas node** (360×480px) with message-anchored fork ports — users pan/zoom the topology, click to activate a branch, and continue the conversation in place. Detours merge back into the parent via append-only merge blocks. History rail + canvas-primary shell, minimap, breadcrumb overlay, and depth-based collapse keep orientation intact as branch counts grow. The v1 wedge is **solo deep-dive learners** running locally with their own LLM key, not team collaboration.

## Core Value

A learner can complete a planned `A → B → C` deep-dive across many forks **without losing orientation** — every detour stays first-class, re-entry takes ≤ 2 interactions, and exploration never erases the planned path.

## Requirements

### Validated

<!-- Inferred from existing scaffold + locked CEO/Eng/Design reviews. None ship-validated yet. -->

(None yet — alpha hasn't shipped)

### Active

<!-- Hypotheses for the v1 private alpha. See REQUIREMENTS.md for IDs and per-category breakdown. -->

- [ ] Single-user local app (stub identity behind a flag; OAuth deferred)
- [ ] Branch-native canvas: every assistant message is forkable into a child thread (Q5: A)
- [ ] Append-only merge block writes child summaries back into the parent thread
- [ ] Hybrid adaptive context inheritance with token-budget summarization, last-N fallback on summarizer failure
- [ ] Disallow forking while a stream is still active
- [ ] Minimap + breadcrumbs for re-entry; depth-based collapse + viewport virtualization
- [ ] Server-side ownership checks on every branch/thread/merge operation (even single-user — pattern stays correct for OAuth-later)
- [ ] Normalized graph persistence: `threads`, `branches`, `edges`, `merge_events`
- [ ] Durable pending-merge queue with retry + DLQ
- [ ] LLM provider: OpenAI via LangChain (`langchain-openai`) integrated through deepagents
- [ ] BYO API key from `.env` on dev machine
- [ ] Local Postgres via docker-compose; no SQLite path
- [ ] Frontend tokens/fonts reconciled to `DESIGN.md` (teal accent, Manrope/Fraunces/IBM Plex Mono, no Inter, no purple) as Phase 1 cleanup
- [ ] **Phase 5b (active):** Canvas-primary two-column shell (History rail · Canvas) — transcript column removed; chat lives inside canvas nodes
- [ ] **Phase 5b:** 360×480 chat branch nodes with message-anchored fork ports, inherited prefix + divider for child branches, live SSE/send on active node only
- [ ] **Phase 5b:** `fork_source_message_id` on branch list API for edge handle wiring; client-composed ancestor message segments (v1)
- [ ] **Phase 5b:** Breadcrumb strip as canvas overlay; merge-back in active child node header; delete `/ui-new` sandbox on ship
- [ ] Feature-flagged release (private alpha gate)
- [ ] Self-hosted Docker deployment to a small VPS (Dockerfile + compose for app + db)
- [ ] Structured logs, counters, and error alerts as the observability baseline

### Out of Scope

<!-- Locked exclusions from CEO-REVIEW + design Pass 7 + this init. Re-adding requires explicit discussion. -->

- Planned learning-path overlay (`A → B → C` visual rail) — CEO scope cut for v1
- Day-one analytics dashboard — deferred
- Team collaboration semantics (sharing, multi-user editing, presence) — wedge is user-zero
- Real-time chat / live collab between humans — not the product
- OAuth / social login / multi-tenant accounts — single-user v1; revisit post-alpha
- Mobile native app — web-first; mobile = responsive layout only
- Marketing landing aesthetic polish — private alpha
- Avatars / emoji picker / attachment composer chrome (design Pass 7 subtraction) — send-only composer
- Span-level fork-from-text — Q5 picked message-level only for v1
- Hosted multi-tenant SaaS deployment — self-hosted single-instance only

## Context

**Strategic / product:**
- Origin doc: `Janaka-no-git-branch-design-20260508-091211.md` (problem framing, why canvas-first beats sidebar outline).
- Locked product/architecture decisions: `CEO-REVIEW.md` (scope, services, error rescue, rollout).
- Locked engineering plan + lanes: `ENG-REVIEW.md` (worktree parallelization A/B/C, gap matrix).
- Locked design contract: `DESIGN.md` (tokens, type stack, motion, ASCII shell, responsive matrix); UI references `ref_docs/ui-reference.png` and `ref_docs/chat-threads.html`.
- Deferred ops items: `TODOS.md` (merge-queue runbook, branch-density load harness, admin merge-event replay).

**Codebase reality (2026-06-13):**
- **v1 private alpha shipped** (Phases 1–6 complete): FastAPI backend with graph persistence, SSE streaming, merge queue, three-column Phase 5 shell with compact 220×72 branch cards + side transcript.
- **UI pivot in progress (Phase 5b):** Approved PRD at `.planning/phases/05b-canvas-chat-node-integration/PRD.md`. Working prototype at `frontend/src/features/new-ui/` (`/ui-new` route) validates chat-in-canvas with message-anchored fork ports, inherited prefix segments, dagre 360×480 layout, and mock send — **production integration at `/` is the 5b goal**.
- **Backend gap for 5b:** `fork_events.source_message_id` exists in DB but is **not exposed** on branch list API — Wave 0 adds `fork_source_message_id` to `BranchResponse`.
- **Phase 5 locks superseded (CEO/design re-open noted):** three-column shell → two-column canvas-primary; compact nodes → chat nodes; transcript column removed; breadcrumbs move to canvas overlay.

**User/usage:**
- Primary user is the project owner (user-zero) running locally on Windows + a self-hosted VPS for "anywhere access".
- BYO OpenAI key in `.env`; no key broker, no per-user keys.

## Constraints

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

## Key Decisions

<!-- Decisions made during questioning + carried over from CEO/Eng/Design reviews. Locked unless re-opened explicitly. -->

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Auth = single-user / stub for v1 (OAuth deferred) | Slashes scope; user is user-zero on local + personal VPS; ownership-check pattern still enforced server-side so OAuth swap is mechanical | — Pending |
| LLM provider = OpenAI via `langchain-openai` | User chose OpenAI; deepagents already brings LangChain so integration is bounded | — Pending |
| API keys = BYO from `.env` (dev machine) | Single-user means no key broker; keep secrets out of repo and out of `VITE_*` | — Pending |
| Database = local Postgres via Docker | Matches existing `psycopg` + Alembic deps; avoids a SQLite-then-rewrite trap | — Pending |
| Deployment = self-hosted Docker on small VPS | User wants anywhere access without managed-platform lock-in; aligns with "private alpha" rollout | — Pending |
| Branch granularity = every assistant message is forkable | Q5 answer; simpler interaction model for v1; span-level fork stays out of scope | — Pending |
| Existing frontend scaffold = keep, fix tokens in Phase 1 | Q6 answer; avoids throwaway work but treats DESIGN.md alignment as a hard cleanup task before features | — Pending |
| Canvas-first architecture (not sidebar outline) | CEO-REVIEW final decision; differentiator vs "enhanced bookmarks" | — Pending |
| Hybrid adaptive context inheritance, token-budget summarization | CEO decision; degrades to last-N + warning on summarizer failure | — Pending |
| Append-only merge block in parent thread | CEO decision; preserves audit trail; pairs with `merge_events` table | — Pending |
| Service split: Branch / Merge / Context / Layout | CEO decision; matches lanes A/B/C in ENG-REVIEW | — Pending |
| Disallow fork while streaming | CEO decision on conflict semantics | — Pending |
| Persistence model = normalized graph (`threads`, `branches`, `edges`, `merge_events`) | CEO decision; supports retries + audit | — Pending |
| Server-side ownership checks per request | CEO decision; enforced even with stub identity | — Pending |
| Viewport virtualization + depth-based collapse | CEO decision; required before exercising 30+ branch graphs | — Pending |
| Test strategy = golden-path + edge contracts (not full matrix) | Eng-review accepted scope cut; eval suite added for summarization quality | — Pending |
| Release = feature-flagged private alpha | CEO + Eng decision; gates risky surfaces | — Pending |
| Design contract LOCKED at Pass 7 (no avatars v1, send-only composer, three-column shell) | Design review confirmed by user; subtraction default | ⚠️ Revisit — Phase 5b supersedes shell + node model |
| Shell = canvas-primary two-column (History · Canvas) | Phase 5b PRD Q24; chat inside nodes replaces side transcript | — Pending |
| Node model = 360×480 chat windows with message-anchored fork ports | `/ui-new` prototype validated; edges use `fork-{messageId}` handles | — Pending |
| Child branch display = client-composed inherited prefix + divider | Q26; `fork_source_message_id` on branch list; no `include_ancestors` API v1 | — Pending |
| Fork affordance = create + navigate in-node | ForkButton on assistant msgs + teal port after children exist (Q25) | — Pending |
| Mobile active node = ~100vw − padding width, height cap ~480 | Q29; inactive nodes stay 360×480 | — Pending |
| Delete `/ui-new` sandbox on 5b ship | Prototype promoted to `features/canvas/chat/` then removed (Q28) | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-13 after Phase 5b UI pivot planning refresh (`/gsd-new-project` + PRD)*
