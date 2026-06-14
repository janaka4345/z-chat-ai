# Roadmap: z-chat-ai — Branching Chat Canvas

## Overview

Six horizontal-layer phases took the project from scaffold to private alpha (Phases 1–6, complete 2026-06-07). **Phase 5b** is an inserted decimal phase that supersedes the Phase 5 three-column shell and compact canvas nodes: it promotes the `/ui-new` prototype into production at `/` — full chat UI inside 360×480 React Flow nodes, message-anchored fork ports, canvas-primary two-column shell (History · Canvas), and live API wiring (SSE, fork, merge). Phase 5b depends on the shipped Phase 3/4 API contract plus one backend addition (`fork_source_message_id` on branch list).

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation & Build Plumbing** (2026-05-10) - DESIGN.md token alignment, real ASGI app, Postgres compose, OpenAI dep, settings module, baseline tests, root README
- [x] **Phase 2: Persistence Layer (Graph Schema)** (2026-05-10) - SQLAlchemy models, Alembic baseline migration, transactional DAO layer, cursor pagination contract
- [x] **Phase 3: Identity, Ownership & Branch/Fork API** - Stub identity middleware, per-request ownership checks, thread/branch/fork endpoints with streaming lock and idempotent concurrent forks (completed 2026-05-30)
- [x] **Phase 4: AI Streaming, Context & Merge Pipeline** - OpenAI via deepagents, SSE streaming, hybrid adaptive context with summarizer + last-N fallback, append-only merge with durable retry queue and DLQ (completed 2026-06-01)
- [x] **Phase 5: Canvas UI — Shell, Topology, Navigation** - Three-column responsive shell, infinite canvas with virtualization + depth-collapse, minimap + breadcrumbs, send-only composer, merge state UX, ARIA + keyboard order (completed 2026-06-04)
- [ ] **Phase 5b: Canvas Chat Node Integration** - Promote `/ui-new` prototype to `/`: chat-in-canvas nodes, message-anchored fork ports, canvas-primary shell, live SSE/fork/merge (INSERTED — supersedes Phase 5 shell/node locks)
- [x] **Phase 6: Observability, Eval & Private Alpha Release** (2026-06-07) - Structured logs + counters + error alerts, summarization eval suite, golden-path contract tests, feature flag gate, Dockerfiles + prod compose, deploy runbook

## Phase Details

### Phase 1: Foundation & Build Plumbing

**Goal**: Clean baseline that runs locally and matches the locked design contract — frontend tokens/fonts align with `DESIGN.md`, backend serves a real `/healthz` from a packaged FastAPI app, Postgres comes up via Docker, OpenAI integration dep is on the lockfile, env validation rejects bad config at startup, and one real test passes on each side.
**Depends on**: Nothing (first phase)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, FOUND-05, FOUND-06, FOUND-07, FOUND-08
**Success Criteria** (what must be TRUE):

  1. `pnpm dev` boots the frontend showing a layout skeleton with the teal accent, Manrope/Fraunces type stack, and no Inter / Plus Jakarta Sans / duplicate `tw-animate-css` import
  2. `uv run uvicorn app.main:app --reload` returns a structured `200 {"status":"ok"}` from `GET /healthz` (no more `print()` stub)
  3. `docker compose up -d postgres` starts a reachable Postgres matching `DATABASE_URL`; backend startup logs a successful DB ping
  4. `pytest` exits 0 with at least one real test (covers `/healthz`); `pnpm test` exits 0 with at least one real test (covers a `frontend/src/lib` or component)
  5. `langchain-openai` appears in `backend/uv.lock` and importing it from `backend/app/` succeeds
  6. Root `README.md` documents `pnpm dev`, the backend run command, `docker compose up postgres`, and where `.env` lives

**Plans**: 2 plans, 1 wave (backend+compose ∥ frontend+docs)

Plans:

- [x] **Wave 1** *(no cross-plan file conflicts — parallel OK)* — 2026-05-10
  - [x] 01-01: Backend ASGI package, settings, `/healthz`, DB ping, Postgres compose, pytest, `langchain-openai`, backend README — FOUND-03..07
  - [x] 01-02: DESIGN-aligned `styles.css`, QueryClientProvider wiring, three-region `/` shell, Vitest, root README — FOUND-01, FOUND-02, FOUND-08

**Cross-cutting constraints:**

- Startup and health responses must not leak secrets (`must_haves` / `<threat_model>` on both plans).
- Canonical backend entry command: `uv run uvicorn app.main:app --reload` (documented in README + backend README).

### Phase 2: Persistence Layer (Graph Schema)

**Goal**: Land the normalized graph data model that every later phase reads and writes — SQLAlchemy 2.0 models for `threads`, `branches`, `edges`, `merge_events`; Alembic baseline migration creating tables and indexes; a thin DAO/repo layer enforcing transactional discipline; documented cursor pagination for branch listings.
**Depends on**: Phase 1
**Requirements**: DATA-01, DATA-02, DATA-03, DATA-04
**Success Criteria** (what must be TRUE):

  1. `alembic upgrade head` (run via `uv run alembic upgrade head`) creates all four tables with the required indexes (`branches.thread_id`, `branches.parent_branch_id`, `edges.parent_branch_id`, `merge_events.target_branch_id`, `merge_events.idempotency_key UNIQUE`)
  2. An integration test round-trips a thread → two branches → one merge_event using the SQLAlchemy models against the live Postgres
  3. DAO methods that mutate more than one table are wrapped in a single transaction (verified by an integration test that asserts rollback on injected failure)
  4. Branch listing DAO returns cursor-paginated results capped at `limit ≤ 100` (documented + unit-tested for cursor edge cases)

**Plans**: 2 plans, 2 waves (schema ∥ — then DAO after schema)

Plans:

- [x] **Wave 1** *(schema is prerequisite for DAO)* — 2026-05-10
  - [x] 02-01: SQLAlchemy models, `ltree` baseline migration, async DB URL on settings, Alembic wiring, schema tests — DATA-01, DATA-02
- [x] **Wave 2** *(blocked on Wave 1 — uses tables)* — 2026-05-10
  - [x] 02-02: Async persistence package, transactional graph repository, keyset branch listing (`limit ≤ 100`), round-trip + rollback + cursor tests — DATA-03, DATA-04

**Cross-cutting constraints:**

- **`[BLOCKING]`** `uv run alembic upgrade head` must succeed on empty Postgres after 02-01 (must_haves / `<schema_push_requirement>` on 02-01).
- No HTTP graph endpoints in Phase 2; repositories stay internal to the FastAPI app package for Phase 3 services.

### Phase 3: Identity, Ownership & Branch/Fork API

**Goal**: Make every branch/thread/fork operation safe and OAuth-ready by enforcing per-request ownership through a stub identity middleware; ship the thread + branch + fork endpoints with the CEO-locked streaming-fork lock and idempotent concurrent-fork semantics.
**Depends on**: Phase 2
**Requirements**: IDEN-01, IDEN-02, IDEN-03, IDEN-04, BRAN-01, BRAN-02, BRAN-03, BRAN-04, BRAN-05
**Success Criteria** (what must be TRUE):

  1. `POST /threads` creates a thread + initial empty branch owned by the dev user resolved from the stub middleware
  2. `POST /branches/{id}/fork` with a `source_message_id` creates a child branch with `parent_branch_id` and the source pointer recorded
  3. Fork attempted while the source branch has an active streaming response returns `409 Conflict` with a structured error body explaining the lock
  4. Two concurrent fork requests with the same `(source_branch_id, source_message_id, client_request_id)` produce exactly one child branch (idempotency contract test passes)
  5. A request forging a different `user_id` against an existing branch returns `403 Forbidden` and writes an audit log entry
  6. All endpoints in this phase enforce `owner_id == current_user.id` checks at the handler boundary (verified by a parametrized authz test sweep)

**Plans**: 3 plans, 3 waves (schema+identity → HTTP API core → contract tests+frontend)

Plans:

- [ ] **Wave 1** *(schema prerequisite for API)*
  - [x] 03-01: Messages/fork_events migration, dev identity deps, error envelope, blocking `alembic upgrade head` — IDEN-01, BRAN-02..05 (data layer)
- [ ] **Wave 2** *(blocked on Wave 1)*
  - [x] 03-02: Authorization helpers, fork/stream services, `/api/v1` routers — IDEN-02, IDEN-03, BRAN-01..05 (backend API core)
- [ ] **Wave 3** *(blocked on Wave 2)*
  - [x] 03-03: Contract tests (authz sweep incl. stream/end), frontend `X-User-Id` client, README — IDEN-02..04, BRAN-01..05

### Phase 4: AI Streaming, Context & Merge Pipeline

**Goal**: Bring the product alive end-to-end on the backend — OpenAI streams real tokens through `deepagents` over SSE, child branches inherit context via the hybrid adaptive policy with a working summarizer + last-N fallback, and merge-back writes go through a durable queue with retry, DLQ, and idempotency.
**Depends on**: Phase 3
**Requirements**: CTX-01, CTX-02, CTX-03, CTX-04, CTX-05, CTX-06, MRG-01, MRG-02, MRG-03, MRG-05
**Success Criteria** (what must be TRUE):

  1. Sending a message in a branch streams OpenAI tokens to a curl-based SSE consumer and persists the final message + outcome before the fork lock releases
  2. A branch whose ancestor token count exceeds the configured threshold uses summarized older turns as inheritance input (verified by inspecting the prompt sent upstream in a test using a deterministic stub LLM)
  3. Forced summarizer failure produces a last-N fallback prompt and the API response carries a structured `warning: {kind: "summarizer_fallback"}` field
  4. `POST /branches/{child_id}/merge` records a `merge_events` row, writes an append-only merge block to the parent branch transcript, and returns success exactly once even when called twice with the same `idempotency_key`
  5. The retry worker drains pending-merge queue entries with exponential backoff, escalates max-attempt failures into a DLQ table/queue, and the DLQ is observable via a CLI or admin endpoint
  6. Two merge events with out-of-order `created_at` resolve into a documented deterministic order (test asserts the canonical ordering rule)

**Plans**: 3 plans, 3 waves (schema+fixtures → SSE pipeline → merge queue)

Plans:

- [x] **Wave 1** *(schema prerequisite)*
  - [x] 04-01: Merge queue + message metadata migration, context settings, Wave 0 test scaffolds, blocking `alembic upgrade head` — CTX-03
- [x] **Wave 2** *(blocked on Wave 1)*
  - [x] 04-02: ContextService, MessagePipelineService, unified SSE POST /messages — CTX-01, CTX-02, CTX-04, CTX-05, CTX-06
- [x] **Wave 3** *(blocked on Wave 2 — shares branches.py / graph_repository)*
  - [x] 04-03: MergeService, MergeQueueWorker, admin DLQ endpoint, merge contract tests — MRG-01, MRG-02, MRG-03, MRG-05

### Phase 5: Canvas UI — Shell, Topology, Navigation

**Goal**: Land the user-facing product — the three-column responsive shell, the infinite canvas with branch nodes/edges, virtualization, depth-collapse, minimap, breadcrumbs, the send-only composer, the streaming UX, and the merge-state UI from the design Pass 2 state table — all consuming the Phase 3/4 API.
**Depends on**: Phase 4 (API contract); Phase 3 (auth + branch endpoints)
**Requirements**: CAN-01, CAN-02, CAN-03, CAN-04, CAN-05, CAN-06, CAN-07, CAN-08, CAN-09, MRG-04
**Success Criteria** (what must be TRUE):

  1. At `≥1024px` the three-column shell renders (History rail · Canvas · Transcript); at `<768px` History becomes an overlay drawer and Transcript becomes a dismissible bottom sheet, matching the responsive matrix in `DESIGN.md`
  2. Active branch is highlighted with the teal accent focus ring; user can navigate from root → leaf via canvas click and via minimap click-to-jump, completing the path in ≤ 2 interactions for any visible branch
  3. Canvas with 100+ synthetic nodes (test fixture) keeps off-screen nodes out of the React tree and applies depth-based collapse beyond the configured depth (verified by a render-count assertion, not just a visual check)
  4. Composer is send-only with no attach / emoji / avatars; `Enter` sends, `Shift+Enter` adds newline, `Esc` dismisses overlays
  5. Streaming responses surface in the transcript with `aria-live="polite"`; landmarks are set (`nav` History, `main` Canvas, `complementary` Transcript); keyboard focus order matches DESIGN.md (History → Canvas active node → Transcript scroll → Composer)
  6. Merge-back UX shows progress, success, and failure-with-retry-countdown states matching the Pass 2 state table; failed merges that hit DLQ surface a clear "queued for retry" banner

**Plans**: 5 plans, 5 waves (read API + scaffolds → shell → canvas → transcript/stream → merge UX)

Plans:

- [ ] **Wave 0** *(read APIs + deps + test scaffolds — blocks all UI)*
  - [x] 05-01: Backend GET threads/messages/merge-events, pytest, @xyflow/react + dagre + shadcn, Vitest scaffolds — CAN-01/02/06, MRG-04 (read surface)
- [x] **Wave 1** *(blocked on Wave 0)*
  - [x] 05-02: Responsive AppShell, URL activeBranchId, History rail + TanStack Query — CAN-01, CAN-02, CAN-07, CAN-09
- [x] **Wave 2** *(blocked on Wave 1)*
  - [x] 05-03: React Flow canvas, dagre layout, depth-collapse, minimap, navigation — CAN-03, CAN-04, CAN-05, CAN-07
- [x] **Wave 3** *(blocked on Wave 2)*
  - [x] 05-04: Transcript SSE streaming, breadcrumbs in header, composer, fork + stream-lock UX — CAN-06, CAN-08, CAN-09
- [x] **Wave 4** *(blocked on Wave 3)*
  - [x] 05-05: Merge-back progress/success/failure/DLQ banner + poll — MRG-04

### Phase 5b: Canvas Chat Node Integration

**Goal**: Replace the Phase 5 three-column shell and compact branch cards with the validated `/ui-new` model — full chat UI inside 360×480 canvas nodes, message-anchored fork ports, inherited prefix display for child branches, and all streaming/fork/merge affordances living inside the active node. Side transcript column is removed; History rail + canvas become the sole shell.
**Depends on**: Phase 4 (SSE, fork, merge APIs); Phase 5 (canvas infrastructure, hooks, merge UX patterns to reuse)
**Supersedes**: Phase 5 locks D-17–D-19 (three-column shell, compact nodes, transcript-as-chat-surface) — CEO/design re-open documented in PRD
**Requirements**: CAN5B-01, CAN5B-02, CAN5B-03, CAN5B-04, CAN5B-05, CAN5B-06, CAN5B-07, CAN5B-08, CAN5B-09, CAN5B-10, CAN5B-11, CAN5B-12
**Prototype source**: `frontend/src/features/new-ui/` → promote to `features/canvas/chat/`; delete sandbox on ship
**PRD**: `.planning/phases/05b-canvas-chat-node-integration/PRD.md`
**UI hint**: yes
**Success Criteria** (what must be TRUE):

  1. `/` renders 360×480 chat branch nodes (not compact cards) for the active thread; first load `fitView`s all nodes (overview first)
  2. Edges use `sourceHandle: fork-{messageId}` from parent assistant bubble; child nodes show inherited prefix + divider + branch-local messages
  3. SSE send/stream works only on active branch node; stream lock disables fork and send with visible UX
  4. Fork from assistant message creates child via API, re-layouts graph, activates child; fork port click jumps to child (picker for siblings)
  5. Merge-back from active child node header with full MRG-04 parity; merge blocks render in message list
  6. Two-column shell (History · Canvas); breadcrumb strip overlays canvas; URL `?thread=&branch=` stays synced
  7. Mobile active node uses responsive width (~100vw − padding); `/ui-new` route and `features/new-ui/` deleted
  8. Golden-path test passes on canvas-primary `/`

**Plans**: 7 plans in 7 execution waves (API lineage → promote + graph → segments → shell → live chat → merge + cleanup → verification)

Plans:

- [ ] **Wave 0** — API lineage
  - [x] 05b-01-PLAN.md — `fork_source_message_id` on `BranchResponse` + repository join + pytest — CAN5B-01
- [ ] **Wave 1** — Module promote + graph *(blocked on Wave 0)*
  - [x] 05b-02-PLAN.md — Create `features/canvas/chat/` from `new-ui`; wire `ChatBranchCanvas` to live branches — CAN5B-02, CAN5B-03
- [ ] **Wave 2** — Message segments *(blocked on Wave 1)*
  - [x] 05b-03-PLAN.md — `useBranchMessageSegments` hook + inherited prefix display — CAN5B-04
- [ ] **Wave 3** — Shell surgery *(blocked on Wave 2)*
  - [x] 05b-04-PLAN.md — Shell layout prep (two-column tokens); breadcrumb overlay; mobile active width — CAN5B-09, CAN5B-10
- [ ] **Wave 4** — Live chat *(blocked on Wave 3)*
  - [x] 05b-05-PLAN.md — SSE + composer in active node; ForkButton; stream lock; `useUpdateNodeInternals`; D-14 cutover — CAN5B-05, CAN5B-06, CAN5B-08
- [ ] **Wave 5** — Merge + cleanup *(blocked on Wave 4)*
  - [x] 05b-06-PLAN.md — Merge-back in child node header; depth-collapse on chat nodes; delete `/ui-new` — CAN5B-07, CAN5B-11
- [ ] **Wave 6** — Verification *(blocked on Wave 5)*
  - [~] 05b-07-PLAN.md — Vitest golden-path + full suite + manual QA checklist — CAN5B-12 *(automated complete; human sign-off pending)*
- [ ] **Wave 7** — UAT gap closure *(blocked on Wave 6 automated gate)*
  - [ ] 05b-08-PLAN.md — Viewport height chain + deferred fitView (UAT 1,2,3,4,10) — CAN5B-09, CAN5B-10
  - [ ] 05b-09-PLAN.md — Fork hover group fix + D-18 scroll-clamped handles (UAT 5,6) — CAN5B-05, CAN5B-06
- [ ] **Wave 8** — Gap re-verification *(blocked on Wave 7)*
  - [ ] 05b-10-PLAN.md — Manual QA re-run + UAT sign-off — CAN5B-12

**Cross-cutting constraints:**

- Read `DESIGN.md` for tokens; flag divergence in PR notes.
- Never hand-edit `routeTree.gen.ts`.
- `nodesDraggable={false}`; dagre L→R; teal `#0D9488` fork color (amber reserved for merge).
- Client-composed inherited prefix v1 — no `include_ancestors` messages API.

### Phase 6: Observability, Eval & Private Alpha Release

**Goal**: Make the system operable and shippable — structured logs and counters on every API call, an error-alert path, the summarization quality eval suite producing a baseline pass/fail, golden-path contract tests covering the full critical flow, the `FF_PRIVATE_ALPHA` gate, Dockerfiles for both apps, a production compose, and a deploy runbook for first-time VPS bring-up.
**Depends on**: Phase 5
**Requirements**: OBS-01, OBS-02, OBS-03, OBS-04, OBS-05, REL-01, REL-02, REL-03, REL-04, REL-05
**Success Criteria** (what must be TRUE):

  1. Every API call emits a structured JSON log line with `request_id`, `user_id`, `route`, `latency_ms`, and `outcome`; verified by log-capture tests on representative endpoints
  2. Counters are emitted (e.g. via stdout sink or `/metrics` endpoint) for: branches created, forks attempted, forks rejected (stream lock), merges queued, merges succeeded, merges DLQed, summarizer fallbacks
  3. Error alerts wired (log-level + counter at minimum; Sentry sink optional via env) and trigger on a forced unhandled-exception test
  4. Summarization eval suite runs against a fixed in-repo corpus and writes a pass/fail report to a known location; CI-runnable with one command
  5. Golden-path contract test suite covers: create-thread → first-message stream → fork-from-message → child-stream → merge-back (success path), summarizer-fallback path, auth-forbidden response, fork-during-stream rejection
  6. With `FF_PRIVATE_ALPHA=0` all branch/merge endpoints return `404`; with `FF_PRIVATE_ALPHA=1` they work normally (toggle test passes)
  7. `docker compose -f docker-compose.prod.yml up --build` builds and runs both Dockerfiles + Postgres + reverse proxy locally; `README.md` documents first-time VPS bring-up, env file location, `alembic upgrade head` migration command, and rollback steps

**Plans**: 6 plans, 4 waves

Plans:

- [x] **Wave 1** *(observability foundation)*
  - [x] 06-01: Structured JSON access logs, Prometheus /metrics, Sentry + exception handler, service counters — OBS-01, OBS-02, OBS-03
- [ ] **Wave 2** *(eval + golden-path — parallel after Wave 1 for 06-03)*
  - [x] 06-02: Summarization eval corpus + offline CLI + baseline report — OBS-04
  - [x] 06-03: Golden-path contract tests with log/metrics assertions — OBS-05 (depends 06-01)
- [ ] **Wave 3** *(feature gate + prod Docker — parallel)*
  - [x] 06-04: FF_PRIVATE_ALPHA router gate + frontend gate page — REL-01 (depends 06-01)
  - [x] 06-05: Backend/frontend Dockerfiles, docker-compose.prod.yml, Caddy — REL-02, REL-03, REL-04
- [ ] **Wave 4** *(runbook)*
  - [x] 06-06: docs/deploy.md + README production section — REL-05 (depends 06-05)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → **5b** → 6 (5b inserted after Phase 5 ship)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Build Plumbing | 2/2 | Complete | 2026-05-10 |
| 2. Persistence Layer (Graph Schema) | 2/2 | Complete | 2026-05-10 |
| 3. Identity, Ownership & Branch/Fork API | 3/3 | Complete    | 2026-05-30 |
| 4. AI Streaming, Context & Merge Pipeline | 3/3 | Complete    | 2026-06-03 |
| 5. Canvas UI — Shell, Topology, Navigation | 5/5 | Complete   | 2026-06-04 |
| **5b. Canvas Chat Node Integration** | **6/10** | **Active** (UAT gaps → 05b-08–10) | — |
| 6. Observability, Eval & Private Alpha Release | 6/6 | Complete    | 2026-06-07 |
