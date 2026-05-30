# Phase 3: Identity, Ownership & Branch/Fork API - Context

**Gathered:** 2026-05-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 3 delivers **stub identity**, **per-request ownership enforcement**, and the **first public graph HTTP API**: create thread (+ root branch), fork from a message, list branches (cursor), and stub stream lifecycle routes that Phase 4 will reuse. Every handler checks `owner_id == current_user.id`. Fork while streaming returns **409** with a structured body. Concurrent forks with the same idempotency triple produce **one** child branch. Unauthorized access returns **403** and emits a structured audit log line.

**In scope:** IDEN-01–04, BRAN-01–05; Alembic migration for **`messages`**, **`fork_events`**, and **`branches.is_streaming`** (and any columns those tables need); FastAPI routers/services/middleware under `backend/app/`; contract tests (authz sweep, stream lock, idempotent fork); minimal frontend env + `X-User-Id` header wiring (IDEN-04).

**Out of scope:** Real OpenAI SSE streaming (Phase 4), merge HTTP endpoints (Phase 4 — but merge must respect `is_streaming` when implemented), durable `audit_logs` table (Phase 6 observability), OAuth/login UI, canvas UI, feature flag gate.

</domain>

<decisions>
## Implementation Decisions

### Dev identity contract (IDEN-01, IDEN-04)
- **D-01:** Resolve `current_user.id` as **`X-User-Id` header when present**, else **`DEV_USER_ID` from settings** (Pydantic-validated UUID).
- **D-02:** When **both header and env are absent**, fall back to a **documented built-in default dev UUID** (constant in settings module + `.env.example` / README); do not fail boot.
- **D-03:** Frontend sends the same identity: **`VITE_DEV_USER_ID`** → attach **`X-User-Id`** on every API `fetch` (shared client helper under `frontend/src/`).
- **D-04:** **Full authz sweep:** resources enforce `owner_id == current_user.id`; a valid UUID that does **not** own the resource → **`403 Forbidden`** + audit (not treated as alternate tenant in v1).

### Message identity for forks (BRAN-02, BRAN-04)
- **D-05:** Add a dedicated **`messages` table** in Phase 3 (Alembic migration): at minimum **`id` (UUID PK)**, **`branch_id` (FK)**, **`role`**, **`content`** (text, may be stub until Phase 4), **`created_at`**.
- **D-06:** **Forkable roles:** **assistant and system only** — fork targeting a **user** message → **`422`** (or **`403`** if framed as policy); aligns with CEO Q5 message-level fork without user-message forks.
- **D-07:** **`POST /threads`** creates thread + root branch with **empty transcript** (zero messages) until Phase 4 streaming persists turns.
- **D-08:** API and DB use **UUID** for **`source_message_id`** everywhere.

### Stream-lock placeholder (BRAN-03)
- **D-09:** Persist streaming state on **`branches.is_streaming`** (boolean, default false) plus **`stream_started_at`** (nullable timestamptz) for rich 409 payloads.
- **D-10:** Expose **public stub stream lifecycle routes** that Phase 4 will reuse (e.g. start/end on a branch) — set/clear `is_streaming` without emitting tokens in Phase 3.
- **D-11:** Fork (and future merge) while locked → **`409 Conflict`** with envelope **`code: "STREAM_LOCK_ACTIVE"`**, human **`message`**, and **`details`**: `{ "branch_id", "stream_started_at", "hint" }` (hint explains retry after response completes).
- **D-12:** Lock scope: **`POST .../fork`** blocked while streaming; **merge operations** (Phase 4 endpoints) **must also check** `is_streaming` on the involved branch(es) and return the same 409 shape.

### Fork idempotency (BRAN-05)
- **D-13:** New **`fork_events`** table with **`UNIQUE (owner_id, source_branch_id, source_message_id, client_request_id)`** and FK to created **child branch** / edge as appropriate.
- **D-14:** Duplicate request (same quadruple, same owner) → **`200 OK`** with **same child branch representation** and **`existing: true`** (idempotent replay, not 409).
- **D-15:** **`client_request_id` required** in fork request body; missing → **`422`**.
- **D-16:** Idempotency scope **includes `owner_id`** in the unique constraint so client keys cannot collide across owners post-OAuth.

### 403 audit trail (IDEN-03) — Claude's discretion
- **D-17:** Phase 3 audit = **structured JSON log line only** (no `audit_logs` Postgres table yet; Phase 6 may add durable storage).
- **D-18:** Emit audit log on **every `403`** from thread/branch/fork (and related graph read/write) endpoints in this phase.
- **D-19:** Each authz audit line includes **`request_id`**, **`attempted_user_id`**, **`owner_id`**, **`resource_type`**, **`resource_id`**, **`route`**, **`outcome`**, **`timestamp`**.
- **D-20:** Log level **`WARNING`** for ownership violations.

### API error envelope — Claude's discretion
- **D-21:** Uniform JSON error body for **`403`**, **`409`**, **`422`**: `{ "code": string, "message": string, "details": object | null }` — not full RFC7807 in Phase 3 (keep shape stable for Phase 5 UI).
- **D-22:** Standard **`code`** values (document in OpenAPI): e.g. **`FORBIDDEN`**, **`STREAM_LOCK_ACTIVE`**, **`VALIDATION_ERROR`**, **`FORK_TARGET_NOT_FORKABLE`**; stream-lock and idempotency responses populate **`details`** as specified above.
- **D-23:** Implement via **FastAPI exception handlers** / shared **`HTTPException` factory** in `backend/app/` so all Phase 3 routes share one envelope.

### Claude's Discretion
- Exact **default dev UUID** constant, middleware vs dependency-injection pattern for `CurrentUser`, and **route path** naming (`/api/v1/...` prefix or not).
- **`messages.content`** nullability vs empty string; minimal seed helpers for tests only.
- **`fork_events`** column names beyond the unique quadruple; whether **`existing`** lives top-level or inside **`details`** (prefer top-level sibling to branch payload for clarity).
- Stub stream route names and request bodies as long as Phase 4 can adopt them without breaking clients.

### Folded Todos

_(None — `todo.match-phase` returned no matches.)_

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and requirements
- `.planning/ROADMAP.md` — Phase 3 goal, success criteria, endpoint list.
- `.planning/REQUIREMENTS.md` — **IDEN-01** through **IDEN-04**, **BRAN-01** through **BRAN-05**.
- `.planning/PROJECT.md` — Stub auth, ownership checks, fork-while-streaming lock.

### Locked product / engineering decisions
- `CEO-REVIEW.md` — Fork while streaming disallowed; per-request ownership; message-level fork (assistant).
- `ENG-REVIEW.md` — Concurrent fork idempotency gap; auth boundary contract tests; golden-path posture.

### Prior phase context
- `.planning/phases/01-foundation-build-plumbing/01-CONTEXT.md` — Settings fail-fast, async FastAPI, README/env patterns.
- `.planning/phases/02-persistence-layer-graph-schema/02-CONTEXT.md` — Four graph tables, async repo, **no messages in Phase 2** (explicitly deferred here).

### Codebase intelligence
- `.planning/codebase/ARCHITECTURE.md` — `backend/app/` package layout target.
- `.planning/codebase/STACK.md` — FastAPI, SQLAlchemy, pytest + httpx.
- `.planning/codebase/INTEGRATIONS.md` — DB integration state.

### Implementation anchors (live code)
- `backend/app/models/graph.py` — `Thread.owner_id`, `Branch`, `Edge`, `MergeEvent` models.
- `backend/app/persistence/graph_repository.py` — `create_thread_with_root_branch`, `add_child_branch`, keyset listing.
- `backend/app/persistence/session.py` — Async engine/session factory.
- `backend/app/settings.py` — Extend with `dev_user_id` / default UUID (pattern for validated env).
- `backend/app/main.py` — FastAPI app; mount routers + exception handlers here or via `app/api/`.
- `frontend/src/env.ts` — Add `VITE_DEV_USER_ID` to client schema for IDEN-04.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`GraphRepository.create_thread_with_root_branch`** — Accepts `owner_id`; wire to `POST /threads` after identity middleware resolves user.
- **`GraphRepository.add_child_branch`** — Creates child + `Edge`; fork service wraps with message validation + `fork_events` idempotency.
- **`GraphRepository.list_branches_keyset`** — Ready for authenticated list endpoint with ownership check on `thread_id`.
- **`Thread.owner_id` column** — Already on model/migration; enforce non-null on create in Phase 3.

### Established Patterns
- **Async SQLAlchemy + `async with session.begin()`** in repository — fork + idempotency insert must share one transaction where BRAN-05 requires atomicity.
- **Pydantic settings** — Mirror frontend `env.ts` discipline for `DEV_USER_ID` / default UUID.
- **Phase 1 pytest DB skip** — Integration tests may use `RUN_DB_INTEGRATION` or live Postgres per Phase 2 research.

### Integration Points
- **New packages:** e.g. `backend/app/api/`, `backend/app/services/`, `backend/app/auth/` (middleware/dependencies), `backend/app/schemas/`.
- **Alembic:** Second migration after `0001_baseline_graph` for `messages`, `fork_events`, `branches.is_streaming`, `stream_started_at`.
- **Frontend:** API client module attaching `X-User-Id`; no login UI.

</code_context>

<specifics>
## Specific Ideas

- Discussion (`/gsd-discuss-phase 3`, 2026-05-30): all six gray areas covered; Areas 5–6 resolved by implementer discretion per user request ("use your best judgement").
- User explicitly chose header+env identity, empty transcripts, UUID messages, stub public stream routes, `fork_events` idempotency with `existing: true` on replay, and owner-scoped idempotency keys.

</specifics>

<deferred>
## Deferred Ideas

- **`audit_logs` Postgres table** — deferred to Phase 6 observability; Phase 3 uses structured logs only (**D-17**).
- **RFC7807 Problem Details** — deferred; custom `{ code, message, details }` is sufficient for v1 (**D-21**).
- **Real SSE / OpenAI streaming** — Phase 4; stub routes only set lock flag in Phase 3.
- **Merge HTTP API** — Phase 4; must honor **D-12** streaming check when implemented.

### Reviewed Todos (not folded)

_(None.)_

</deferred>

---

*Phase: 3-Identity, Ownership & Branch/Fork API*
*Context gathered: 2026-05-30*
