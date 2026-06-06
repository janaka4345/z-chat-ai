# Phase 4: AI Streaming, Context & Merge Pipeline - Context

**Gathered:** 2026-06-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 4 delivers production chat execution on the backend: one request streams assistant tokens over SSE, branch context inheritance uses the locked hybrid adaptive policy, summarizer fallback is surfaced as a warning, and merge-back writes are processed through an idempotent durable queue with retry and DLQ visibility.

**In scope:** CTX-01, CTX-02, CTX-03, CTX-04, CTX-05, CTX-06, MRG-01, MRG-02, MRG-03, MRG-05.

**Out of scope:** Canvas merge UX states (MRG-04, Phase 5), observability hardening/eval suite (Phase 6), OAuth/multi-user auth.
</domain>

<decisions>
## Implementation Decisions

### Area 1: Chat + SSE API shape
- **D-01:** Use a **unified endpoint** `POST /api/v1/branches/{branch_id}/messages` that accepts user input and returns `text/event-stream`.
- **D-02:** Existing `POST /branches/{id}/stream/start|end` endpoints remain **internal support routes**, not the primary public client flow.
- **D-03:** SSE payloads use **minimal JSON events**: token delta events and a final done event.
- **D-04:** On mid-stream failure, persist partial assistant output and finish with a structured completion error/warning payload before releasing stream lock.

### Area 2: Ancestor context assembly
- **D-05:** Inherited context is **path-only**: root-to-fork ancestry plus child branch turns.
- **D-06:** Include **system, user, and assistant** roles in inherited context.
- **D-07:** When threshold is exceeded, **summarize oldest prefix only** and keep recent turns raw.
- **D-08:** Summarizer fallback must set API warning `warning.kind = "summarizer_fallback"` and persist warning metadata with the final assistant outcome.

### Area 3: Merge block payload
- **D-09:** Parent transcript receives a **structured append-only merge summary block** (not raw replay).
- **D-10:** Merge block includes metadata: `source_branch_id`, `source_branch_path`, `merged_at`, `merge_event_id`.
- **D-11:** Duplicate merge `idempotency_key` returns success with reference to existing merge result, and **does not write a second block**.
- **D-12:** Merge blocks are always appended at transcript tail according to canonical merge ordering.

### Area 4: Out-of-order merge ordering (MRG-05)
- **D-13:** Apply a deterministic canonical ordering rule using merge event timestamps with a stable tiebreaker (`merge_event_id`) to resolve out-of-order arrivals.
- **D-14:** Ordering rule must be explicitly documented and enforced by tests that inject out-of-order `created_at`.

### Area 5: Queue + worker topology
- **D-15:** Use a **durable pending-merge queue** with retry worker and exponential backoff; failed max-attempt items go to DLQ.
- **D-16:** Keep implementation simple for v1, but expose DLQ visibility through CLI or admin endpoint per roadmap criterion.

### Area 6: Agent surface for v1
- **D-17:** Use the minimal v1 surface aligned to roadmap: OpenAI via `langchain-openai` routed through `deepagents`, without expanding scope to non-required tool/memory complexity.

### User directive
- **D-18:** For areas 3-6, the user explicitly selected: **"use recommended options for this and all other question sections."**

### Folded Todos
_(None.)_
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and requirements
- `.planning/ROADMAP.md` — Phase 4 goal, dependencies, and success criteria.
- `.planning/REQUIREMENTS.md` — CTX-01..06, MRG-01..03, MRG-05 contracts.
- `.planning/PROJECT.md` — locked product constraints and provider decision.

### Prior phase context
- `.planning/phases/03-identity-ownership-branch-fork-api/03-CONTEXT.md` — stream-lock/error envelope/idempotency decisions to preserve.
- `.planning/phases/02-persistence-layer-graph-schema/02-CONTEXT.md` — persistence conventions and transaction expectations.
- `.planning/phases/01-foundation-build-plumbing/01-AI-SPEC.md` — Phase 4 ownership for full AI runtime contract.

### Locked review decisions
- `CEO-REVIEW.md` — hybrid adaptive context, append-only merge, fallback strategy, queue durability.
- `ENG-REVIEW.md` — merge/stream/fallback contract test risk areas.

### Implementation anchors (live code)
- `backend/app/api/branches.py` — existing branch list/fork/stream routes and authz integration.
- `backend/app/services/stream_service.py` — current stream lock lifecycle behavior.
- `backend/app/models/graph.py` — `merge_events`, `messages`, and branch streaming columns.
- `backend/app/persistence/graph_repository.py` — merge event recording and transaction helper patterns.
- `backend/app/main.py` — backend startup/env constraints and router integration point.
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable assets
- Existing authz dependencies and error envelope from Phase 3 can be reused for stream and merge endpoints.
- `StreamService` already toggles `is_streaming` and `stream_started_at`; can be wrapped inside unified message stream flow.
- `MergeEvent` model and repository persistence path exist; extend with queue state handling rather than reinventing merge identity.

### Established patterns
- Async SQLAlchemy transaction boundaries (`_managed_transaction`) are already in use for mutation operations.
- API routes use explicit request context + ownership checks before service calls.
- Tests already validate idempotency and stream lock conflicts for fork; Phase 4 should mirror this test style for merge/stream contracts.

### Integration points
- Add/extend message streaming route in `backend/app/api/`.
- Add context-assembly and summarizer service in `backend/app/services/`.
- Add queue worker and DLQ inspection entrypoint (CLI/admin endpoint) in backend runtime surface.

### Constraints to preserve
- Fork lock remains active until stream completion is persisted.
- No scope expansion into frontend merge UX or full observability suite in this phase.
</code_context>

<deferred>
## Deferred Ideas
_(None raised in this discussion.)_
</deferred>
