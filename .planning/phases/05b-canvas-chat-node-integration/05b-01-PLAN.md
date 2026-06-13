---
phase: 05b-canvas-chat-node-integration
plan: "05b-01"
type: execute
wave: 0
depends_on: []
files_modified:
  - backend/app/schemas/branches.py
  - backend/app/persistence/graph_repository.py
  - backend/app/api/branches.py
  - backend/tests/test_api_read_routes.py
  - frontend/src/lib/api-client.ts
autonomous: true
requirements:
  - CAN5B-01
must_haves:
  truths:
    - "GET /api/v1/threads/{id}/branches returns fork_source_message_id for forked child branches"
    - "Root branches return fork_source_message_id: null"
    - "Frontend BranchSummary type includes fork_source_message_id and compiles"
  artifacts:
    - path: backend/app/schemas/branches.py
      provides: "BranchResponse.fork_source_message_id field"
      contains: "fork_source_message_id"
    - path: backend/tests/test_api_read_routes.py
      provides: "test_list_branches_includes_fork_source_message_id"
    - path: frontend/src/lib/api-client.ts
      provides: "BranchSummary.fork_source_message_id"
  key_links:
    - from: backend/app/persistence/graph_repository.py
      to: backend/app/models/graph.py
      via: "OUTER JOIN ForkEvent ON child_branch_id"
      pattern: "outerjoin\\(ForkEvent"
    - from: backend/app/api/branches.py
      to: backend/app/schemas/branches.py
      via: "BranchResponse mapping with lineage field"
      pattern: "fork_source_message_id"
---

<objective>

Deliver **Wave 0** backend lineage: expose `fork_source_message_id` on branch list via LEFT JOIN on `fork_events.child_branch_id`, with pytest coverage and matching frontend type (**CAN5B-01**, **D-17**).

**Purpose:** Unblocks message-anchored edges (CAN5B-03) and client-composed inherited prefix (CAN5B-04). Without this field, `buildChatFlowElements` cannot set `sourceHandle: fork-{messageId}`.

**Output:** Enriched branch list API, green pytest, `BranchSummary` type update.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md
@.planning/phases/05b-canvas-chat-node-integration/05b-PATTERNS.md
@.planning/phases/05b-canvas-chat-node-integration/PRD.md
@backend/app/schemas/branches.py
@backend/app/persistence/graph_repository.py
@backend/app/api/branches.py
@backend/app/models/graph.py
@backend/tests/test_api_read_routes.py
@backend/tests/test_api_fork.py
@frontend/src/lib/api-client.ts

</context>

<tasks>

<task type="auto">

<name>Task 1: Extend BranchResponse schema and GraphRepository list join</name>

<files>
backend/app/schemas/branches.py, backend/app/persistence/graph_repository.py
</files>

<read_first>

- `backend/app/schemas/branches.py` — existing `BranchResponse` fields
- `backend/app/persistence/graph_repository.py` — `list_branches_keyset` (lines ~475–517)
- `backend/app/models/graph.py` — `ForkEvent.child_branch_id`, `ForkEvent.source_message_id`
- `.planning/phases/05b-canvas-chat-node-integration/05b-PATTERNS.md` — repository JOIN pattern
- `.planning/phases/05b-canvas-chat-node-integration/PRD.md` — R-B1

</read_first>

<action>

1. Add **`fork_source_message_id: uuid.UUID | None = None`** to **`BranchResponse`** in **`backend/app/schemas/branches.py`** (per **D-17**, PRD R-B1).
2. Modify **`list_branches_keyset`** in **`graph_repository.py`** to return enriched rows: **`select(Branch, ForkEvent.source_message_id).outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)`** preserving existing thread filter, keyset cursor, and `(created_at, id)` ordering.
3. Return type: **`list[tuple[Branch, uuid.UUID | None]]`** (or small dataclass) — root branches with no fork event get **`None`** for source message id.
4. Do **not** change auth, pagination limits, or route paths — enrich payload only (RESEARCH Pattern 1).

</action>

<acceptance_criteria>

- Schema includes nullable `fork_source_message_id`
- Repository OUTER JOIN uses `ForkEvent.child_branch_id == Branch.id`
- Keyset pagination behavior unchanged for existing callers

</acceptance_criteria>

<verify>

<automated>cd backend && uv run pytest tests/test_api_read_routes.py -q --collect-only 2>&1 | grep -c fork_source || true; cd backend && uv run python -c "from app.schemas.branches import BranchResponse; assert 'fork_source_message_id' in BranchResponse.model_fields"</automated>

</verify>

<done>

- Branch list query joins fork_events at read time
- Root branches map to null lineage field

</done>

</task>

<task type="auto">

<name>Task 2: Map lineage in API route + pytest + frontend BranchSummary</name>

<files>
backend/app/api/branches.py, backend/tests/test_api_read_routes.py, frontend/src/lib/api-client.ts
</files>

<read_first>

- `backend/app/api/branches.py` — `list_thread_branches` mapping (lines ~40–71)
- `backend/tests/test_api_read_routes.py` — `test_branch_messages_include_merge_block` scaffold
- `backend/tests/test_api_fork.py` — fork via API creates real `fork_events` row (lines ~47–67)
- `.planning/phases/05b-canvas-chat-node-integration/05b-PATTERNS.md` — test pattern for lineage assertion
- `frontend/src/lib/api-client.ts` — existing `BranchSummary` type

</read_first>

<action>

1. Update **`list_thread_branches`** in **`branches.py`**: map repository tuples to **`BranchResponse`** with explicit **`fork_source_message_id=source_message_id`** (do not rely on ORM-only `model_validate` for join field).
2. Add **`test_list_branches_includes_fork_source_message_id`** in **`test_api_read_routes.py`**: create thread + branch via existing fixtures; POST fork with known **`source_message_id`** (mirror **`test_api_fork.py`** — **do not** use `seed_branch_chain` alone since it may skip `fork_events`); GET **`/api/v1/threads/{thread_id}/branches`**; assert child branch has matching UUID string, root has **`null`**.
3. Add **`fork_source_message_id: string | null`** to **`BranchSummary`** in **`frontend/src/lib/api-client.ts`** — JSON deserializes automatically once backend ships.
4. Run full **`test_api_read_routes.py`** module — existing tests remain green (PRD R-B2).

</action>

<acceptance_criteria>

- Forked child branch in list response includes correct `fork_source_message_id`
- Root branch returns `null`
- Frontend TypeScript compiles with new field
- All read-route pytest tests pass

</acceptance_criteria>

<verify>

<automated>cd backend && uv run pytest tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id -x && cd frontend && pnpm exec tsc --noEmit</automated>

</verify>

<done>

- CAN5B-01 complete: API + types + automated test green

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| client→API | Branch list is owner-scoped; new field is read-only lineage metadata |
| API→DB | JOIN must not leak cross-thread fork events |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-01 | Information disclosure | `list_thread_branches` | mitigate | Keep `authorize_thread_owner` before query; no change to auth path |
| T-05b-02 | Tampering | Branch list response | accept | Field is derived from immutable fork_events; no client write |
| T-05b-SC | Tampering | npm/pip installs | accept | No new packages in this plan |

</threat_model>

<verification>

- `uv run pytest tests/test_api_read_routes.py -x` passes including new lineage test
- `pnpm exec tsc --noEmit` passes with updated `BranchSummary`

</verification>

<success_criteria>

- Branch list API returns `fork_source_message_id` per CAN5B-01
- Wave 1 frontend plans unblocked

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-01-SUMMARY.md` when done

</output>
