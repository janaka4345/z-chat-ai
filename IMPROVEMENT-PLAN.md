# Architecture & Codebase Improvement Plan

> **RC Status (`rc/hardening-and-ops`):** All P0–P3 hardening items and `TODOS.md` operational items have been implemented and verified on `rc/hardening-and-ops` across 12 per-issue topic branches. See [`docs/security-pre-public-checklist.md`](docs/security-pre-public-checklist.md) for the manual pre-public secret-rotation/history-scrub checklist, and [`TODOS.md`](TODOS.md) for optional live-API sign-off follow-ups (`05b-UAT` browser walkthrough and `python -m eval.summarization --live`).

This document catalogs the flawed decisions, security/reliability risks, frontend bugs, and doc-code drift identified during a full-stack audit of `z-chat-ai`. Items are prioritized from **P0 (Critical)** to **P3 (Cleanup & Doc Sync)** with exact file references and concrete remediation steps.

---

## P0 — Critical Security & Data Integrity

### 1. Admin Queue Endpoints Leak Cross-Tenant Data Without Authorization
- **Location:** `backend/app/api/admin.py:16-49`
- **Issue:** `GET /api/v1/admin/merge-queue/dlq` and `GET /api/v1/admin/merge-queue/pending` inject `user: CurrentUser` and immediately discard it (`del user` at lines 25 and 43), returning all tenants' `MergeEvent` rows (including `last_error` strings) to any authenticated caller. Violates `AGENTS.md` / `CODING_STANDARDS.md` per-request ownership rules.
- **Action:** Gate `/admin/*` behind an explicit admin role/allowlist check (e.g., `ADMIN_USER_IDS` env setting) or scope query results strictly to threads owned by `user.id`.

### 2. Global `idempotency_key` Uniqueness Enables Cross-Tenant Collisions
- **Location:** `backend/app/models/graph.py:179`, `backend/app/persistence/graph_repository.py:117-138`
- **Issue:** `uq_merge_events_idempotency_key` is globally unique across the entire table. If User B submits the same `idempotency_key` as User A, `enqueue_merge_event` catches `IntegrityError` and returns User A's `MergeEvent` ID.
- **Action:** Add `owner_id` (or scope the unique constraint to `(target_branch_id, idempotency_key)`) via a new Alembic migration, and filter the conflict lookup by `target_branch_id` / `owner_id`.

### 3. Header-Spoofable Identity & Dead `APP_SECRET`
- **Location:** `backend/app/auth/dependencies.py:18-37`, `backend/app/settings.py:19-21`
- **Issue:** `get_current_user` trusts a raw `X-User-Id` header with no cryptographic verification or environment guard, while `APP_SECRET` (`min_length=16`) is validated in `Settings` but never used anywhere.
- **Action:** Restrict `X-User-Id` header fallback to `ENV=dev` (or sign dev cookies/tokens with `APP_SECRET`), and implement real JWT/OAuth verification before opening beyond local/private-alpha use.

### 4. CORS Typo, Permissive Wildcards & Missing Rate Limiting
- **Location:** `backend/app/main.py:90-103`
- **Issue:** `_default_cors_origins` contains a domain typo (`"https://z-chzat-ai.orynlabs.site"` at line 94) and pairs `allow_credentials=True` with `allow_methods=["*"]` and `allow_headers=["*"]`. Additionally, LLM streaming and mutation endpoints have no rate limiting.
- **Action:** Fix the typo (`z-chat-ai.orynlabs.site`), explicitly enumerate allowed methods (`GET`, `POST`, `OPTIONS`) and headers (`Content-Type`, `X-User-Id`, `X-Request-Id`), and add rate limiting (e.g., `slowapi` or Caddy rate-limit middleware) on `POST /branches/{id}/messages` and `/fork`.

### 5. Git History Secret Hygiene (`.env.prod`)
- **Location:** Git commit `6b81ff0^` (`.env.prod` was tracked until 2026-12-03)
- **Issue:** Although untracked in `6b81ff0`, `.env.prod` remains in git history with placeholder/smoke credentials (`POSTGRES_PASSWORD`, `APP_SECRET`).
- **Action:** Ensure all production secrets are rotated and never match anything in `6b81ff0^`; optionally scrub `.env.prod` from git history with `git filter-repo` before making the repo public.

---

## P1 — Reliability, Scaling & Deployment

### 6. In-Process `MergeQueueWorker` Breaks Horizontal Scaling & Serverless
- **Location:** `backend/app/main.py:74-78`, `backend/app/services/merge_worker.py`, `backend/app/persistence/graph_repository.py:164-200`, `backend/vercel.json`
- **Issue:** `MergeQueueWorker` runs as an `asyncio.Task` inside the FastAPI lifespan without `SELECT ... FOR UPDATE SKIP LOCKED` or distributed locking. Running multiple Uvicorn workers/replicas causes race conditions, while on Vercel serverless (`backend/vercel.json`) lifespan tasks do not stay alive, stranding `merge_events` in `pending`. Also contradicts `ENG-REVIEW.md:36` (which specified a separate worker topology).
- **Action:** Extract `MergeQueueWorker` into a standalone worker entrypoint (`python -m app.worker`), add a `worker` service to `docker-compose.prod.yml`, and use `SELECT ... FOR UPDATE SKIP LOCKED` when claiming due `merge_events`. If deploying serverless, trigger merge processing via a cron/queue webhook instead of an in-process loop.

### 7. Permanent Stream Lock on Process Crash & `ValueError` → `500`
- **Location:** `backend/app/services/stream_service.py:17-35`, `backend/app/api/branches.py:224-236`
- **Issue:** `Branch.stream_started_at` is stored when `is_streaming` is set to `True`, but no TTL/staleness check exists. If a backend process crashes or is OOM-killed mid-stream, the branch stays permanently locked (`409 STREAM_LOCK_ACTIVE`). Additionally, `start_stream`/`end_stream` raise `ValueError("branch not found")` instead of `AppError`, producing `500 INTERNAL_ERROR`.
- **Action:** Add a configurable `STREAM_LOCK_TTL_SECONDS` check (e.g., auto-expire locks older than 120s in `start_stream` and `fork_from_message`), and raise `AppError` (`404`/`403`) instead of `ValueError`.

### 8. Broken `frontend/Dockerfile` & Stale `docs/deploy.md` After TanStack Start Removal
- **Location:** `frontend/Dockerfile`, `docs/deploy.md:53, 195`, `frontend/package.json`
- **Issue:** Commit `4a4d845` removed TanStack Start and deleted `srvx` and the `start` script from `frontend/package.json`. However, `frontend/Dockerfile` still runs `CMD ["pnpm", "start"]`, which will fail in `docker compose -f docker-compose.prod.yml up --build`.
- **Action:** Update `frontend/Dockerfile` to build the Vite SPA (`pnpm build`) and serve `dist/` via a lightweight static server (e.g., `nginx:alpine` or `caddy:alpine`) with SPA fallback to `index.html`, and update `docs/deploy.md` to match.

### 9. `deepagents` Mandate Bypassed in `AgentRuntime`
- **Location:** `backend/app/services/agent_runtime.py:40-106`, `AGENTS.md`, `CODING_STANDARDS.md:16`
- **Issue:** `AGENTS.md` and `CODING_STANDARDS.md` mandate routing OpenAI calls through `deepagents` so provider swapping stays bounded. `AgentRuntime.create_agent()` builds `create_deep_agent(...)`, but `stream_completion()` and `summarize()` bypass it and instantiate `ChatOpenAI` directly.
- **Action:** Either route `stream_completion()` and `summarize()` through `self.create_agent()` (using LangGraph `astream_events` / `ainvoke`), or explicitly update `AGENTS.md` and `CODING_STANDARDS.md` to document direct `langchain-openai` usage as the intentional design.

---

## P2 — Performance, Correctness & UX Bugs

### 10. N+1 Ancestry Query, In-Memory JSON Scan & `JSON`/`JSONB` Mismatch
- **Location:** `backend/app/persistence/graph_repository.py:202-218, 673-688`, `backend/app/models/graph.py:111`, `backend/alembic/versions/0003_merge_queue_message_metadata.py:65`
- **Issue:**
  - `load_branch_ancestry_chain` loops `session.get(Branch, current_id)` (N+1 queries) instead of querying `LTREE` (`Branch.path @> target_path`) with a GiST index.
  - `merge_block_exists_for_event` loads all `merge_block` messages into Python memory and loops over `metadata_json` instead of filtering in SQL.
  - `Message.metadata_json` is declared as `JSON` in the ORM model but `JSONB` in migration `0003`.
- **Action:** Change `Message.metadata_json` to `postgresql.JSONB`, add a GiST index on `branches.path`, replace the ancestry loop with an `LTREE` `@>` query, and filter `merge_block_exists_for_event` with a SQL JSONB `@>` / `->>` predicate.

### 11. Schema Integrity: Nullable `Thread.owner_id` & Missing FK on `ForkEvent`
- **Location:** `backend/app/models/graph.py:41-43, 138-140`
- **Issue:** `Thread.owner_id` is `nullable=True`, yet `authorize_thread_owner` rejects `thread.owner_id != user.id`, making `NULL`-owner rows permanently inaccessible. `ForkEvent.source_message_id` has no foreign key to `messages.id`.
- **Action:** Backfill/enforce `nullable=False` on `Thread.owner_id` and add an FK (`messages.id`, `ON DELETE CASCADE` or `SET NULL`) on `ForkEvent.source_message_id`.

### 12. Duplicate Message Queries & Silent Stream Abort on Node Switch
- **Location:** `frontend/src/features/canvas/chat/use-message-stream.ts:55-79`, `frontend/src/features/canvas/chat/chat-branch-node.tsx:273-276`
- **Issue:** `useMessageStream` runs a redundant `useQuery(queryKeys.messages(branchId))` alongside `useBranchMessageSegments`, and its `useEffect` aborts the active `AbortController` whenever `branchId` changes—silently killing an in-progress SSE stream if the user clicks another node.
- **Action:** Remove the unused `useQuery` from `useMessageStream`, and either lift active stream controllers to a canvas-level map keyed by `branchId` or warn/confirm before aborting an active stream on navigation.

### 13. Unclickable Expand Chevron & One-Way Depth Collapse
- **Location:** `frontend/src/features/canvas/chat/chat-branch-node.tsx:416, 426-435`, `frontend/src/features/canvas/chat/depth-collapse.ts:22-66`
- **Issue:** On inactive depth-3 nodes, the inner container has `pointer-events-none`, and the `"Expand nested branches"` button lacks `pointer-events-auto`, making it unclickable until the node is activated. Furthermore, once expanded, there is no UI to collapse the subtree back, and `isAncestorOf` expands all descendants (`depth 4, 5, 6+`) at once.
- **Action:** Add `pointer-events-auto` to the expand button, add a collapse toggle when expanded, and consider single-level expansion (`depth + 1`).

### 14. Unstable `nodeTypes` Memo & Eager Blocking Pagination
- **Location:** `frontend/src/features/canvas/chat/chat-branch-canvas.tsx:257-289`, `frontend/src/lib/api-client.ts:171-204`
- **Issue:** `nodeTypes` is recreated in `useMemo` whenever `activeBranchId`, `allBranches`, `childrenByForkMessage`, or `nodeWidthsByBranchId` changes (and includes unused `fitViewToBranch`), forcing React Flow to re-register node types and defeating `memo(ChatBranchNode)`. Separately, `fetchAllKeysetPages` drains all pages in a blocking `for (;;)` loop, negating cursor pagination benefits on large graphs.
- **Action:** Keep `nodeTypes` static (`useMemo(..., [])`) and pass dynamic state via `node.data` or a stable context; switch `listBranchMessages` to `useInfiniteQuery` for incremental scrollback loading.

### 15. Frontend Error Boundaries & Accessibility Gaps
- **Location:** `frontend/src/routes/__root.tsx`, `frontend/src/routes/index.tsx`, `frontend/src/features/canvas/chat/chat-branch-node.tsx:66-90`, `frontend/src/features/canvas/chat/branch-breadcrumbs.tsx:44`, `frontend/src/features/canvas/chat/fork-button.tsx:97`, `frontend/src/features/canvas/chat/chat-branch-canvas.tsx:394-408`
- **Issue:**
  - Missing `errorComponent` on routes (`CODING_STANDARDS.md` requirement).
  - `CanvasHome` (`canvas-home.tsx:28-47`) and `HistoryRail` (`history-rail.tsx:28-36`) have `retry: false` (making status-specific retry branches dead code) and fall through to an empty `<AppShell />` on `500` errors.
  - `ForkChildPicker` lacks `role="menu"`, `aria-expanded`, `Escape` dismissal, and outside-click handling.
  - `ForkButton` is hidden at `opacity-0` until hover (inaccessible on touch devices); `BranchBreadcrumbs` buttons are below 44px touch height; `<Controls />` is missing from `ReactFlow`.
- **Action:** Add route `errorComponent`s, surface a clean error banner on `500` bootstrap failures, add proper ARIA/keyboard/click-outside handling to `ForkChildPicker`, keep `ForkButton` subtly visible on touch devices (`pointer: coarse`), and add `<Controls />`.

---

## P3 — Design Token Drift, Eval & Doc/Repo Hygiene

### 16. Design Token Drift & Broken Dark Mode
- **Location:** `frontend/src/styles.css:52, 68, 71-124` and canvas components
- **Issue:** `styles.css` defines `--radius: 1.4rem` (`22.4px`) and `--spacing: 0.27rem` (`4.32px`), conflicting with `DESIGN.md` (`4px` base unit; `sm 6px / md 10px / lg 14px`). Meanwhile, canvas components hardcode light-mode hexes (`#F4F5F7`, `#FFFFFF`, `#0F1419`, `#0D9488`) instead of semantic CSS variables, making `.dark` tokens dead code.
- **Action:** Align `--radius` / `--spacing` with `DESIGN.md`, and migrate hardcoded hexes to Tailwind semantic tokens (`bg-background`, `bg-card`, `text-foreground`, `border-border`) or remove unused `.dark` CSS variables if light-only is intentional.

### 17. Frontend Code Hygiene & Redundancies
- **Location:**
  - `branchTitle` duplicated in `chat-graph-layout.ts:17-21`, `branch-display.ts:124-135`, `branch-path.ts:9-13` (inconsistent `"Root"` vs `"Branch"` fallback).
  - `frontend/src/routes/__root.tsx:6-7` uses relative imports without `.tsx` extensions (violating `AGENTS.md`).
  - `frontend/package.json:25-28` pins `"latest"` for TanStack packages.
  - Leftover dead/Next.js files: `frontend/src/lib/home-shell.tsx`, `"use client"` directives in `message.tsx:1` and `sonner.tsx:1` (plus `useTheme()` without `ThemeProvider`), and `eslint-disable-next-line` in `use-fork-handle-sync.ts:106`.
  - Backend minor dead code: `backend/app/api/branches.py:197-202, 218-223`, `graph_repository.py:579-582`, and `GET /api/v1/me` mounted outside `FF_PRIVATE_ALPHA` (`backend/app/main.py:198`).
- **Action:** Consolidate `branchTitle` into `branch-path.ts`, pin exact TanStack versions, clean up imports/dead files, and gate `/api/v1/me` behind `require_private_alpha` if intended for alpha-only.

### 18. Stubbed Summarization Eval
- **Location:** `backend/eval/summarization/runner.py:22-36`
- **Issue:** `stub_summarize` uses a deterministic SHA-256 hash + regex slice rather than calling the real LLM summarizer, so it tests plumbing rather than semantic summarization quality.
- **Action:** Keep the deterministic stub as a fast CI smoke check, and add an `--live` flag to run the 10-fixture corpus against `AgentRuntime.summarize()` for pre-release quality checks.

### 19. Deferred Ops Items, UAT & Cross-Doc Contradictions
- **Locations:** `TODOS.md`, `.planning/STATE.md`, `.planning/REQUIREMENTS.md`, `.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md`, `backend/README.md:109`, `.github/workflows/ci.yml:31`, `frontend/vercel.json`
- **Action:**
  1. Complete live browser verification of `05b-UAT.md` (items 1–10) and close out Phase 5b in `STATE.md` / `ROADMAP.md` / `REQUIREMENTS.md`.
  2. Implement the 3 deferred `TODOS.md` items: merge-queue incident runbook, **30 / 100 / 300 branch synthetic load harness** (with Playwright/Vitest latency assertions), and safe-mode admin merge-event replay CLI.
  3. Align `postgres:16` (`.github/workflows/ci.yml`) with `pgvector/pgvector:pg18` (`docker-compose*.yml`), fix `backend/README.md:109` pagination sort docs, reconcile the "No Vercel" constraint (`REQUIREMENTS.md:164`) vs `frontend/vercel.json`, and resolve the `PRD.md` Q15 ("decorative attach/emoji") vs Pass 7 ("send-only composer") contradiction.
