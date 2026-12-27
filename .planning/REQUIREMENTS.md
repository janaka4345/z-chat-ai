# Requirements: z-chat-ai — Branching Chat Canvas

**Defined:** 2026-05-10
**Core Value:** A learner completes a planned `A → B → C` deep-dive across many forks without losing orientation; every detour stays first-class, re-entry takes ≤ 2 interactions.

## v1 Requirements

Requirements for the private alpha. Each maps to exactly one roadmap phase via the Traceability table.

### Foundation

<!-- Repo cleanup, design alignment, build/dev plumbing that everything else depends on. -->

- [ ] **FOUND-01**: Frontend tokens, fonts, and CSS imports in `frontend/src/styles.css` match `DESIGN.md` (teal accent, Manrope/Fraunces/IBM Plex Mono, no Inter, no Plus Jakarta Sans, no duplicate `tw-animate-css`)
- [ ] **FOUND-02**: TanStack Query `QueryClientProvider` wraps the app tree using the same `QueryClient` instance built in `getContext()` (replaces the empty stub provider)
- [ ] **FOUND-03**: Backend has a real ASGI entry under `backend/app/main.py` (replaces `backend/main.py` print stub) with `/healthz` returning `200`
- [ ] **FOUND-04**: `langchain-openai` added to `backend/pyproject.toml`; lockfile regenerated
- [ ] **FOUND-05**: `backend/.env.example` documents required keys (`OPENAI_API_KEY`, `DATABASE_URL`, app secret); a Pydantic settings module validates them at startup
- [ ] **FOUND-06**: `pytest` + `httpx` added to backend dev deps; `backend/tests/test_health.py` exercises `/healthz` and runs green
- [ ] **FOUND-07**: `docker-compose.yml` at repo root brings up Postgres locally; `.env.example` lists the matching `DATABASE_URL`
- [ ] **FOUND-08**: Root `README.md` documents `pnpm dev`, `uv run` API command, and `docker compose up postgres` for local bring-up

### Identity & Access

<!-- Single-user / dev identity that still enforces server-side ownership so OAuth swap is mechanical later. -->

- [x] **IDEN-01**: Backend exposes a stub identity middleware that resolves a fixed dev user id from a header / env (no real login UI)
- [x] **IDEN-02**: Every branch / thread / merge endpoint enforces `owner_id == current_user.id` on read and write paths
- [x] **IDEN-03**: Unauthorized access returns `403 Forbidden` with structured error body and is recorded in the audit log
- [x] **IDEN-04**: Frontend reads / writes via the same fixed identity (no login screen ships); a single env-driven flag toggles the dev identity on

### Persistence (Graph Schema)

<!-- Normalized graph tables locked by CEO-REVIEW. -->

- [ ] **DATA-01**: SQLAlchemy 2.0 models exist for `threads`, `branches`, `edges`, `merge_events` matching the CEO-REVIEW schema
- [ ] **DATA-02**: Alembic baseline migration creates the four tables with required indexes (`branches.thread_id`, `branches.parent_branch_id`, `edges.parent_branch_id`, `merge_events.target_branch_id`, `merge_events.idempotency_key UNIQUE`)
- [ ] **DATA-03**: Repository / DAO layer wraps every cross-table mutation in a single transaction
- [ ] **DATA-04**: Pagination strategy documented and implemented for branch listings (cursor-based, `limit ≤ 100`)

### Branch & Fork

<!-- Core fork lifecycle including the streaming lock. -->

- [x] **BRAN-01**: User can start a new top-level thread; first branch is created with empty transcript
- [x] **BRAN-02**: User can fork from any assistant message in a branch into a child branch (message-level granularity per Q5)
- [x] **BRAN-03**: Fork is rejected with a clear error if the source branch has an active streaming response in flight
- [x] **BRAN-04**: Forked child branch records `parent_branch_id` + the source `message_id` for breadcrumb / merge wiring
- [x] **BRAN-05**: Concurrent fork attempts on the same source message resolve to a single child branch (idempotent on `(source_branch_id, source_message_id, client_request_id)`)

### Context & Streaming

<!-- Adaptive context inheritance + token-budget summarization + LLM streaming. -->

- [x] **CTX-01**: Backend integrates OpenAI via `langchain-openai` through `deepagents`; chat completion endpoint streams tokens to the frontend
- [x] **CTX-02**: Child branch context is built by hybrid adaptive inheritance (full ancestor turns until token budget; then summarization of older turns)
- [x] **CTX-03**: Token-budget threshold for switching to summarization is configurable (env-driven default)
- [x] **CTX-04**: When summarizer call fails, system falls back to last-N raw turns and surfaces a user-visible warning on the affected branch
- [x] **CTX-05**: Streaming uses Server-Sent Events (SSE) and is consumed by the frontend message component without blocking the canvas
- [x] **CTX-06**: Stream completion (success or error) is persisted before the fork lock releases

### Merge

<!-- Append-only merge block + durable retry queue. -->

- [x] **MRG-01**: User can trigger "merge back" on a child branch; backend records a `merge_events` row and writes an append-only merge block to the parent branch
- [x] **MRG-02**: Merge writes go through a durable pending-merge queue with retry worker, exponential backoff, and a max-attempt DLQ
- [x] **MRG-03**: Merge handler is idempotent on `merge_events.idempotency_key` (replay-safe)
- [x] **MRG-04**: Frontend shows merge progress, success state, and failure-with-retry-countdown per the design Pass 2 state table
- [x] **MRG-05**: Out-of-order merge events are rejected or reordered deterministically (documented behavior, not silent drift)

### Canvas Chat Integration (Phase 5b)

<!-- Supersedes parts of Phase 5 shell/node model. Prototype: frontend/src/features/new-ui/ -->

- [ ] **CAN5B-01**: Branch list API returns `fork_source_message_id: UUID | null` per branch (join on `fork_events.child_branch_id`); root branches return `null`
- [x] **CAN5B-02**: Production canvas renders 360×480 chat branch nodes (not 220×72 compact cards) with dagre L→R layout and depth-collapse
- [x] **CAN5B-03**: Edges attach via `sourceHandle: fork-{messageId}` on parent assistant bubble fork ports
- [x] **CAN5B-04**: Child nodes display inherited message prefix through fork source, "Continued from fork" divider, then branch-local messages (`useBranchMessageSegments` + client composition)
- [x] **CAN5B-05**: SSE streaming + send-only composer run only on the active branch node; `StreamLockStrip` disables fork/send while streaming
- [x] **CAN5B-06**: Fork from assistant message in active node → API → re-layout → activate child; `ForkButton` on hover/focus; port + branch-point after children exist
- [x] **CAN5B-07**: Merge-back control, poll, and DLQ banner in active child node header; `merge_block` messages render in segment list
- [x] **CAN5B-08**: Two-column shell (History rail · Canvas only); transcript column, `TranscriptSlot`, and mobile transcript bottom sheet removed
- [x] **CAN5B-09**: Breadcrumb strip overlays canvas panel (not transcript header); all navigation paths (node click, minimap, breadcrumbs, history, fork port) sync `?thread=&branch=` and `fitView`
- [x] **CAN5B-10**: Mobile active node expands to ~100vw − padding width; inactive nodes remain 360×480; height cap ~480px
- [x] **CAN5B-11**: `/ui-new` route and `features/new-ui/` deleted after promotion to `features/canvas/chat/`
- [x] **CAN5B-12**: Golden-path test covers thread → send → fork → send on child → merge back on canvas-primary `/`

### Canvas & Navigation (Phase 5 — superseded items)

<!-- Original Phase 5 requirements; shell/node items superseded by CAN5B-* above. -->

- [x] **CAN-01**: ~~Three-column shell~~ → superseded by CAN5B-08 (two-column canvas-primary)
- [x] **CAN-02**: ~~Mobile transcript bottom sheet~~ → superseded by CAN5B-08 (removed)
- [x] **CAN-03**: Canvas renders branch nodes with parent → child edges, active branch highlighted with the teal accent focus ring *(node size superseded by CAN5B-02)*
- [x] **CAN-04**: Viewport virtualization keeps off-screen nodes out of the React tree; depth-based collapse hides branches beyond a configurable depth
- [x] **CAN-05**: Minimap shows full topology at reduced scale and supports click-to-jump to any node
- [x] **CAN-06**: ~~Breadcrumbs above transcript~~ → superseded by CAN5B-09 (canvas overlay)
- [x] **CAN-07**: User can re-locate any active branch in ≤ 2 interactions (keyboard or mouse), measured against the success criteria
- [x] **CAN-08**: Composer is send-only (no attach, no emoji, no avatars per design Pass 7) *(moves into active canvas node per CAN5B-05)*
- [x] **CAN-09**: ARIA landmarks set *(transcript landmark removed; canvas node becomes primary chat surface — revisit in 5b UI-SPEC)*

### Reliability & Observability

<!-- Structured logs, counters, error alerts, eval baseline. -->

- [x] **OBS-01**: Backend emits structured JSON logs (request id, user id, route, latency, outcome) for every API call
- [x] **OBS-02**: Counters are emitted for: branches created, forks attempted/rejected, merges queued/succeeded/dlqed, summarizer fallbacks
- [x] **OBS-03**: Error alerts wired (at minimum: log-level + counter; Sentry optional via env)
- [x] **OBS-04**: Summarization quality eval suite runs against a fixed corpus and emits a pass/fail report (baseline established)
- [x] **OBS-05**: Golden-path contract tests exist for: create thread, fork, stream, merge-back, summarizer fallback, auth-forbidden response

### Release & Deploy

<!-- Feature flag, dual Docker Compose (self-hosted VPS) + Vercel serverless deployment. -->

- [x] **REL-01**: Backend supports a feature-flag env (`FF_PRIVATE_ALPHA`) that gates all branch/merge endpoints behind a 404 when off
- [x] **REL-02**: `Dockerfile` for backend (Python 3.13 + uv + uvicorn) builds and runs locally
- [x] **REL-03**: `Dockerfile` for frontend (static Vite SPA bundle served via `nginx:alpine` on port `3000` with SPA fallback and immutable asset caching) builds and runs locally
- [x] **REL-04**: Dual deployment topologies supported: production `docker-compose.prod.yml` (app + standalone merge worker + db + static Nginx frontend + Caddy) for VPS self-hosting, and `backend/vercel.json` + `frontend/vercel.json` (with Vercel Cron merge-queue tick) for serverless deployment
- [x] **REL-05**: Deployment runbook in `docs/deploy.md` (linked from `README.md`) covers first-time VPS bring-up, Vercel serverless config, env vars, migration command, and rollback

## v2 Requirements

Acknowledged but deferred. Tracked here so they are not re-litigated as "missing" during alpha.

### Identity (real)

- **IDEN-V2-01**: OAuth login (Google or GitHub) replacing dev stub
- **IDEN-V2-02**: Multi-tenant ownership model with per-user data isolation tests

### Operations

- **OPS-V2-01**: Merge-queue incident runbook (per `TODOS.md` item 1)
- **OPS-V2-02**: Synthetic branch-density load harness at 30 / 100 / 300 branches (per `TODOS.md` item 2)
- **OPS-V2-03**: Admin merge-event replay tool with safe / dry-run modes (per `TODOS.md` item 3)
- **OPS-V2-04**: Hosted (multi-tenant) deployment story

### Product

- **PROD-V2-01**: Span-level fork (select text inside a message → fork from that span)
- **PROD-V2-02**: Multi-provider LLM router (Anthropic / Google in addition to OpenAI)
- **PROD-V2-03**: Settings UI for user-supplied API key (today: `.env` only)

## Out of Scope

Explicitly excluded for v1. Includes reasoning to prevent re-adding.

| Feature | Reason |
|---------|--------|
| Planned learning-path overlay (`A → B → C` visual rail) | CEO-REVIEW cut from v1 scope; canvas + breadcrumbs are sufficient |
| Day-one analytics dashboard | Deferred per CEO-REVIEW; structured logs are the v1 baseline |
| Team collaboration (sharing, presence, multi-user editing) | Wedge is user-zero personal learning |
| Real-time chat between humans | Not the product; this is a learning canvas |
| OAuth / social login | Single-user v1; pattern stays correct so swap is mechanical (see IDEN-V2-01) |
| Mobile native app | Web-first; mobile = responsive layout only |
| Marketing landing aesthetic polish | Private alpha; subtraction default per design Pass 7 |
| Avatars in messages | Design Pass 7 confirmed: initials chip / neutral glyph at most |
| Three-column shell (History · Canvas · Transcript) | Superseded by Phase 5b canvas-primary two-column shell |
| Side transcript column as chat surface | Chat lives inside canvas nodes (CAN5B-02..05) |
| Compact 220×72 branch cards | Superseded by 360×480 chat nodes |
| Mobile transcript bottom sheet | Removed in 5b; canvas-primary on all breakpoints |
| Span-level fork-from-text | Q5 picked message-level only for v1 |
| Hosted multi-tenant SaaS | Self-hosted single-instance only for v1 |
| SQLite fallback | Postgres from day one; avoid the "two databases" trap |
| Multi-provider LLM router | OpenAI only for v1 (see PROD-V2-02) |

## Traceability

Each v1 requirement maps to exactly one roadmap phase. Updated by `/gsd-new-project` after roadmap creation; re-validated at every phase transition.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Pending |
| FOUND-02 | Phase 1 | Pending |
| FOUND-03 | Phase 1 | Pending |
| FOUND-04 | Phase 1 | Pending |
| FOUND-05 | Phase 1 | Pending |
| FOUND-06 | Phase 1 | Pending |
| FOUND-07 | Phase 1 | Pending |
| FOUND-08 | Phase 1 | Pending |
| DATA-01 | Phase 2 | Pending |
| DATA-02 | Phase 2 | Pending |
| DATA-03 | Phase 2 | Pending |
| DATA-04 | Phase 2 | Pending |
| IDEN-01 | Phase 3 | Complete |
| IDEN-02 | Phase 3 | Complete |
| IDEN-03 | Phase 3 | Complete |
| IDEN-04 | Phase 3 | Complete |
| BRAN-01 | Phase 3 | Complete |
| BRAN-02 | Phase 3 | Complete |
| BRAN-03 | Phase 3 | Complete |
| BRAN-04 | Phase 3 | Complete |
| BRAN-05 | Phase 3 | Complete |
| CTX-01 | Phase 4 | Complete (04-02) |
| CTX-02 | Phase 4 | Complete (04-02) |
| CTX-03 | Phase 4 | Complete (04-01) |
| CTX-04 | Phase 4 | Complete (04-02) |
| CTX-05 | Phase 4 | Complete (04-02) |
| CTX-06 | Phase 4 | Complete (04-02) |
| MRG-01 | Phase 4 | Complete |
| MRG-02 | Phase 4 | Complete |
| MRG-03 | Phase 4 | Complete |
| MRG-05 | Phase 4 | Complete |
| MRG-04 | Phase 5 | Complete (05-05) |
| CAN-01 | Phase 5 | Complete (05-02) |
| CAN-02 | Phase 5 | Complete (05-02) |
| CAN-03 | Phase 5 | Complete (05-03) |
| CAN-04 | Phase 5 | Complete (05-03) |
| CAN-05 | Phase 5 | Complete (05-03) |
| CAN-06 | Phase 5 | Complete (05-04) |
| CAN-07 | Phase 5 | Complete (05-02, 05-03) |
| CAN-08 | Phase 5 | Complete (05-04) |
| CAN-09 | Phase 5 | Complete (05-04) |
| CAN5B-01 | Phase 5b | Pending |
| CAN5B-02 | Phase 5b | Complete |
| CAN5B-03 | Phase 5b | Complete |
| CAN5B-04 | Phase 5b | Complete |
| CAN5B-05 | Phase 5b | Complete |
| CAN5B-06 | Phase 5b | Complete |
| CAN5B-07 | Phase 5b | Complete |
| CAN5B-08 | Phase 5b | Complete |
| CAN5B-09 | Phase 5b | Complete |
| CAN5B-10 | Phase 5b | Complete |
| CAN5B-11 | Phase 5b | Complete |
| CAN5B-12 | Phase 5b | Complete (automated); manual QA pending |
| OBS-01 | Phase 6 | Complete (06-01) |
| OBS-02 | Phase 6 | Complete (06-01) |
| OBS-03 | Phase 6 | Complete (06-01) |
| OBS-04 | Phase 6 | Complete (06-02) |
| OBS-05 | Phase 6 | Complete (06-03) |
| REL-01 | Phase 6 | Complete |
| REL-02 | Phase 6 | Complete |
| REL-03 | Phase 6 | Complete |
| REL-04 | Phase 6 | Complete |
| REL-05 | Phase 6 | Complete |

**Coverage:**

- v1 requirements: 63 total (Foundation 8 · Identity 4 · Persistence 4 · Branch 5 · Context 6 · Merge 5 · Canvas 9 · Canvas Chat 12 · Observability 5 · Release 5)
- Mapped to phases: 63
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-10*
*Last updated: 2026-06-13 after Phase 5b UI pivot (`/gsd-new-project` + PRD)*
