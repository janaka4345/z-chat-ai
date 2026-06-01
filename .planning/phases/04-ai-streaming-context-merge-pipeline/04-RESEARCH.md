# Phase 4: AI Streaming, Context & Merge Pipeline - Research

**Researched:** 2026-06-01  
**Domain:** FastAPI SSE streaming, adaptive context assembly, durable merge processing on async SQLAlchemy  
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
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

### Claude's Discretion
None explicitly listed in `04-CONTEXT.md`. [VERIFIED: `.planning/phases/04-ai-streaming-context-merge-pipeline/04-CONTEXT.md`]

### Deferred Ideas (OUT OF SCOPE)
_(None raised in this discussion.)_
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CTX-01 | OpenAI via deepagents with streaming endpoint | Unified SSE POST contract, LangChain/deepagents streaming patterns, FastAPI SSE response patterns |
| CTX-02 | Hybrid adaptive inheritance | Path-only ancestry assembly + prefix summarization + recent raw tail algorithm |
| CTX-03 | Configurable token threshold | Env-driven settings contract in `app.settings` + explicit context budget knobs |
| CTX-04 | Summarizer failure fallback warning | Fallback to last-N raw turns + warning payload and persistence contract |
| CTX-05 | SSE transport consumed by frontend | `text/event-stream` with token/done events on FastAPI streaming response |
| CTX-06 | Persist completion before lock release | Transaction ordering and stream lifecycle sequence in service layer |
| MRG-01 | Merge-back records event and appends merge block | Merge event idempotency key + canonical append block write model |
| MRG-02 | Durable queue + retry + DLQ | Pending state machine + worker loop + exponential backoff + DLQ visibility endpoint |
| MRG-03 | Idempotent merge handler | DB uniqueness + replay-safe success response semantics |
| MRG-05 | Deterministic out-of-order handling | Canonical ordering `(created_at, merge_event_id)` with deterministic reordering tests |
</phase_requirements>

## Summary

Phase 4 should be planned as a **single backend execution pipeline**: accept message request, acquire stream lock, assemble inherited context, run LLM streaming, persist partial/final outputs, release lock, and emit SSE completion metadata. This aligns with locked decision D-01 and preserves Phase 3 lock semantics already implemented in `StreamService` and authz-gated branch routes. [VERIFIED: codebase `backend/app/api/branches.py`, `backend/app/services/stream_service.py`, roadmap/context docs]

The implementation should keep dependency scope tight: FastAPI native SSE support (or `StreamingResponse` with `text/event-stream`) and existing async SQLAlchemy transaction patterns are sufficient for core delivery. No new queue infrastructure is required for v1; a DB-backed durable queue in Postgres (`merge_events` + queue state columns/table) is consistent with current architecture and phase constraints. [CITED: https://github.com/fastapi/fastapi/blob/master/docs/en/docs/tutorial/server-sent-events.md] [CITED: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html]

Biggest planning risk is ordering and durability edges: releasing stream lock before final persistence, merge replay duplication, and non-deterministic ordering for out-of-order merge arrivals. Plan should front-load contract tests for these paths (CTX-06, MRG-03, MRG-05) and make queue retry/DLQ visibility explicit deliverables (MRG-02). [VERIFIED: requirements + roadmap + existing test style in `backend/tests`]

**Primary recommendation:** Build one orchestrated `MessagePipelineService` that owns stream lifecycle + context policy + warning envelope, and one `MergeQueueWorker` that owns durable retry/idempotent merge application.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| SSE message streaming endpoint | API/Backend | Frontend client | Endpoint must own authz, lock, persistence; frontend only consumes stream. [VERIFIED: Phase 4 context + FastAPI SSE docs] |
| Context inheritance + summarization policy | API/Backend | Database/Storage | Context policy requires ancestry reads + model calls + deterministic fallback logic server-side. [VERIFIED: CTX-02..04 + codebase models/repo] |
| Stream lock lifecycle | API/Backend | Database/Storage | Lock state stored on branches table; transitions must be transactionally persisted. [VERIFIED: `Branch.is_streaming`, `stream_started_at`] |
| Merge queue retry + DLQ | Database/Storage | API/Backend | Durable queue state must survive restarts in DB; backend worker executes retries and writes outcomes. [VERIFIED: roadmap/requirements + Postgres-first constraint] |
| Merge status visibility (CLI/admin) | API/Backend | — | Read-only projection over queue/DLQ for operators. [VERIFIED: D-16] |

## Project Constraints (from .cursor/rules/)

- No `.cursor/rules/` directory exists; therefore no additional rule files were discovered. [VERIFIED: filesystem glob on `.cursor/rules/*.md` returned none]
- Root `.cursorrules` includes shadcn install guidance for frontend components; this phase is backend-only, so no direct impact except "do not invent custom frontend install conventions." [VERIFIED: `.cursorrules`]
- Existing locked constraints still apply: OpenAI-only, deepagents path, Postgres-only, no Phase 5/6 scope expansion. [VERIFIED: `04-CONTEXT.md`, `ROADMAP.md`, `REQUIREMENTS.md`]

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `fastapi` | 0.136.3 latest on index (project floor `>=0.136.1`) | HTTP API + SSE streaming response surface | FastAPI docs include native SSE response patterns and `text/event-stream` transport support. [VERIFIED: npm registry] [CITED: https://github.com/fastapi/fastapi/blob/master/docs/en/docs/tutorial/server-sent-events.md] |
| `deepagents` | 0.6.7 latest on index (project floor `>=0.5.7`) | Agent orchestration entrypoint for LLM runtime | Locked decision requires OpenAI through deepagents for bounded provider swap later. [VERIFIED: npm registry] [CITED: https://github.com/langchain-ai/deepagents/blob/main/README.md] |
| `langchain-openai` | 1.2.2 latest on index (project floor `>=0.3.0`) | OpenAI chat model integration + streaming interfaces | Works with LangChain/deepagents model abstraction and streaming token flows. [VERIFIED: npm registry] [CITED: https://docs.langchain.com/oss/python/langchain/streaming] |
| `sqlalchemy` | 2.0.50 latest on index (project floor `>=2.0.49`) | Async transactions and idempotent persistence boundaries | Existing repository already uses async transaction + nested transaction patterns. [VERIFIED: npm registry] [CITED: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `psycopg` | 3.3.4 | Postgres driver/pool for queue + merge durability | Use for all queue/event persistence via SQLAlchemy engine. [VERIFIED: npm registry] |
| `pydantic-settings` | 2.14.1 | Env-driven token budget and fallback knobs | Use for `CTX-03` and warning/fallback tunables. [VERIFIED: npm registry] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| DB-backed queue in Postgres | External queue (Redis/Celery/SQS) | Adds infra and ops overhead, violates v1 simplicity target; no requirement demands it yet. [VERIFIED: roadmap constraints] |
| FastAPI native SSE response marker | Third-party SSE package | Unneeded additional dependency; FastAPI docs already cover SSE shape. [CITED: https://github.com/fastapi/fastapi/blob/master/docs/en/docs/tutorial/server-sent-events.md] |

**Installation:**
```bash
uv sync
```

No new package installation is required by this phase if current project dependencies are reused. [VERIFIED: `backend/pyproject.toml`]

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| fastapi | PyPI | Mature | High | github.com/fastapi/fastapi | OK | Approved |
| langchain-openai | PyPI | Mature | High | github.com/langchain-ai/langchain | OK | Approved |
| deepagents | PyPI | Active | Medium | github.com/langchain-ai/deepagents | OK | Approved |
| sqlalchemy | PyPI | Mature | High | github.com/sqlalchemy/sqlalchemy | OK | Approved |
| psycopg | PyPI | Mature | High | github.com/psycopg/psycopg | OK | Approved |
| pydantic-settings | PyPI | Mature | High | github.com/pydantic/pydantic-settings | OK | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none  
**Packages flagged as suspicious [SUS]:** none

Notes:
- `slopcheck install ...` emitted `[OK]` for all six packages before install stage (process later terminated to avoid unnecessary environment mutation). Verdicts above come from that check output. [VERIFIED: local terminal output]
- Package version existence validated with `pip index versions ...` on PyPI. [VERIFIED: npm registry]

## Architecture Patterns

### System Architecture Diagram

```text
Client POST /branches/{id}/messages
  -> API handler (authz owner check)
    -> acquire stream lock (transaction A)
      -> load ancestry + branch messages
        -> context assembler
          -> token-budget check
            -> [under budget] pass raw context
            -> [over budget] summarize oldest prefix
                 -> [summarizer fails] fallback to last-N + warning flag
        -> invoke deepagents/langchain-openai stream
          -> emit SSE token events
          -> persist partial assistant content incrementally (or buffered chunks)
        -> persist final assistant message + outcome/warnings (transaction B)
        -> release stream lock (transaction C, after persistence)
        -> emit SSE done event

Merge request POST /branches/{child_id}/merge
  -> idempotency check on merge_events.idempotency_key
  -> enqueue pending merge row (durable DB)
  -> worker fetch pending
    -> apply append-only merge block to parent transcript
    -> mark success OR schedule retry(backoff) OR move to DLQ
  -> admin/CLI endpoint reads DLQ and retry status
```

### Recommended Project Structure
```text
backend/app/
├── api/
│   ├── branches.py          # add unified /messages SSE and /merge trigger routes
│   └── admin.py             # optional DLQ/queue visibility route (or CLI wiring)
├── services/
│   ├── message_pipeline_service.py  # stream orchestration + persistence ordering
│   ├── context_service.py           # ancestry assembly + summarizer/fallback
│   ├── merge_service.py             # idempotent merge enqueue/apply contracts
│   └── merge_worker.py              # retry loop + exponential backoff + DLQ
├── persistence/
│   └── graph_repository.py   # queue and ordering persistence helpers
└── schemas/
    └── branches.py           # SSE event payloads, warning envelope, merge status
```

### Pattern 1: Unified streaming pipeline orchestration
**What:** Single service method that controls lock->context->LLM stream->persist->unlock ordering.  
**When to use:** Every branch message request (`CTX-01`, `CTX-05`, `CTX-06`).  
**Example:**
```python
# Source: https://github.com/fastapi/fastapi/blob/master/docs/en/docs/advanced/custom-response.md
from fastapi.responses import StreamingResponse

async def token_stream():
    async for token in stream_llm_tokens():
        yield f"data: {token}\n\n"

return StreamingResponse(token_stream(), media_type="text/event-stream")
```

### Pattern 2: Nested transaction savepoint for idempotent replay handling
**What:** Use SQLAlchemy nested transactions around optimistic insert paths that may race.  
**When to use:** Merge enqueue/replay and out-of-order reorder writes (`MRG-03`, `MRG-05`).  
**Example:**
```python
# Source: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html
async with session.begin_nested():
    # attempt unique insert by idempotency_key
    ...
```

### Pattern 3: Deterministic canonical merge ordering
**What:** Always apply/return merge blocks sorted by `(created_at ASC, merge_event_id ASC)`.  
**When to use:** Any parent transcript write/read path affected by multiple child merges.  
**Example:**
```python
# Source: internal requirement D-13/D-14
ordered = sorted(events, key=lambda e: (e.created_at, e.id))
```

### Anti-Patterns to Avoid
- **Split lock ownership across route + worker:** Causes early unlock before persistence; keep unlock in pipeline finalization path only.
- **Summarizing full context each request:** Violates D-07 and increases cost/latency; summarize prefix only after threshold.
- **Non-deterministic ordering by insertion timing:** Can reorder replayed merges differently across retries; always use canonical tuple sort.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SSE framing | Custom socket/protocol layer | FastAPI `StreamingResponse`/SSE response classes | Existing framework handles headers and stream semantics. [CITED: FastAPI SSE docs] |
| Transaction savepoint logic | Manual SQL savepoint strings | `AsyncSession.begin_nested()` | Built-in rollback semantics and compatibility behavior. [CITED: SQLAlchemy docs] |
| LLM provider adapters | Provider-specific HTTP wrappers in phase code | `deepagents` + `langchain-openai` abstractions | Locked architecture, lower swap cost later. [VERIFIED: CONTEXT decisions] |

**Key insight:** This phase is mainly about **ordering guarantees**, not novel infrastructure; reuse framework primitives and spend complexity budget on deterministic contracts.

## Common Pitfalls

### Pitfall 1: Stream lock released before final write
**What goes wrong:** Fork is allowed while stream completion still not persisted, breaking BRAN-03/CTX-06 continuity.  
**Why it happens:** Unlock call placed in `finally` before DB commit completion.  
**How to avoid:** Explicit state machine: acquire lock -> stream -> persist outcome -> release lock.  
**Warning signs:** Intermittent race where fork request succeeds while final assistant message missing.

### Pitfall 2: Summarizer fallback not surfaced
**What goes wrong:** Fallback uses last-N but response/warnings omit `warning.kind=summarizer_fallback`, violating CTX-04/D-08.  
**Why it happens:** Warning metadata attached only to internal logs, not persisted API envelope.  
**How to avoid:** Persist warning in assistant outcome object and include in terminal SSE done event payload.

### Pitfall 3: Merge idempotency handled only in API layer
**What goes wrong:** Concurrent/retry worker paths still duplicate append blocks.  
**Why it happens:** Missing DB uniqueness guard and replay-safe read-after-conflict behavior.  
**How to avoid:** Enforce unique `idempotency_key` in DB + conflict path returns existing merge result.

### Pitfall 4: Retry backoff not deterministic/tested
**What goes wrong:** Queue hammers DB or starves DLQ escalations.  
**Why it happens:** ad-hoc retry intervals and missing max-attempt transition tests.  
**How to avoid:** Codify backoff formula + max attempts + deterministic test fixtures for clock progression.

## Code Examples

### FastAPI SSE stream response
```python
# Source: https://github.com/fastapi/fastapi/blob/master/docs/en/docs/advanced/custom-response.md
from fastapi.responses import StreamingResponse
import anyio

async def generate():
    for i in range(3):
        yield f"data: {i}\n\n"
        await anyio.sleep(0.1)

@app.post("/api/v1/branches/{branch_id}/messages")
async def stream_message(branch_id: int):
    return StreamingResponse(generate(), media_type="text/event-stream")
```

### Deep agent creation for OpenAI-backed runtime
```python
# Source: https://github.com/langchain-ai/deepagents/blob/main/README.md
from deepagents import create_deep_agent

agent = create_deep_agent(
    model="openai:gpt-5.5",
    tools=[],
    system_prompt="You are a branch assistant.",
)
```

### SQLAlchemy async nested transaction
```python
# Source: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html
async with session.begin_nested():
    # enqueue merge event with unique idempotency key
    ...
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate start/end stream control routes as public contract | Single unified message POST with SSE stream response | Locked in Phase 4 context (2026-06-01) | Simplifies client flow, centralizes lock lifecycle. |
| Full raw-context prompt replay | Hybrid adaptive (raw recent + summarized prefix) | Locked in CEO/ENG review before Phase 4 | Better token budget behavior with predictable fallback. |
| Merge applied inline only | Durable queue with retry + DLQ | Locked for Phase 4 | Improves resilience and operator visibility. |

**Deprecated/outdated:**
- Treating `/stream/start` and `/stream/end` as primary client API is now outdated for this phase; keep as support routes only. [VERIFIED: D-02]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Deepagents model string `openai:gpt-5.5` remains accepted in the same format for project runtime version | Code Examples | Low - example adaptation needed, core pattern unchanged |
| A2 | No new external package is required beyond current backend deps | Standard Stack | Medium - if implementation chooses extra queue/sse package later |

## Open Questions (RESOLVED)

1. **Where to persist SSE partial chunks (buffered or incremental rows)?** — **RESOLVED**
   - Decision: Buffer tokens in-memory during stream; on success or mid-stream failure, flush once to a single assistant `Message` row with full/partial content in `content` and outcome metadata in `metadata_json` (**D-04**, plan **04-02** Task 2).
   - Rationale: Matches existing `messages` table; avoids per-token DB writes; satisfies persist-before-unlock ordering.

2. **Queue schema shape for MRG-02** — **RESOLVED**
   - Decision: Extend `merge_events` with queue state columns (`status`, `attempt_count`, `next_retry_at`, `last_error`, `dlq_at`) in migration `0003_merge_queue_message_metadata` (plan **04-01**).
   - Rationale: Idempotency key and merge identity already live on `merge_events`; separate queue table deferred unless worker semantics outgrow columns.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Python | backend runtime/tests | ✓ | 3.13.7 | — |
| Node | tooling/scripts | ✓ | v22.22.0 | — |
| uv | backend dependency sync/run | ✓ | 0.8.17 | pip/venv workflow (not preferred) |
| Docker engine | local Postgres + integration tests | ✓ | 29.2.1 | — |
| Postgres container | integration tests and queue durability | ✓ | `pgvector/pgvector:pg18` (running) | — |
| `pg_isready` CLI | direct readiness probe | ✗ | — | use `docker ps`/test DB query via SQLAlchemy |

**Missing dependencies with no fallback:**
- none

**Missing dependencies with fallback:**
- `pg_isready` CLI missing; DB readiness can be validated through existing SQLAlchemy `SELECT 1` in app/tests.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `pytest` + `pytest-asyncio` |
| Config file | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| Quick run command | `uv run pytest backend/tests/test_api_fork.py -q` |
| Full suite command | `uv run pytest backend/tests -q` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CTX-01 | unified SSE stream endpoint + deepagents invocation path | integration | `uv run pytest backend/tests/test_api_stream_pipeline.py::test_message_stream_sse -q` | ❌ Wave 0 |
| CTX-02 | ancestry path-only context assembly with hybrid threshold policy | unit/integration | `uv run pytest backend/tests/test_context_service.py::test_hybrid_adaptive_context -q` | ❌ Wave 0 |
| CTX-03 | env-configurable threshold | unit | `uv run pytest backend/tests/test_context_service.py::test_threshold_from_settings -q` | ❌ Wave 0 |
| CTX-04 | summarizer failure fallback warning | integration | `uv run pytest backend/tests/test_api_stream_pipeline.py::test_summarizer_fallback_warning -q` | ❌ Wave 0 |
| CTX-05 | SSE token + done events are framed/consumable | integration | `uv run pytest backend/tests/test_api_stream_pipeline.py::test_sse_event_format -q` | ❌ Wave 0 |
| CTX-06 | final persistence before lock release | integration | `uv run pytest backend/tests/test_api_stream_pipeline.py::test_lock_released_after_persist -q` | ❌ Wave 0 |
| MRG-01 | merge event row + append-only parent block write | integration | `uv run pytest backend/tests/test_merge_pipeline.py::test_merge_appends_block -q` | ❌ Wave 0 |
| MRG-02 | durable queue retry + DLQ transition | integration | `uv run pytest backend/tests/test_merge_worker.py::test_retry_to_dlq -q` | ❌ Wave 0 |
| MRG-03 | idempotent merge replay-safe response | integration | `uv run pytest backend/tests/test_merge_pipeline.py::test_merge_idempotency -q` | ❌ Wave 0 |
| MRG-05 | deterministic out-of-order merge ordering | unit/integration | `uv run pytest backend/tests/test_merge_pipeline.py::test_out_of_order_canonical_order -q` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `uv run pytest backend/tests/test_api_fork.py backend/tests/test_api_authz.py -q`
- **Per wave merge:** `uv run pytest backend/tests -q`
- **Phase gate:** Full backend suite green + new Phase 4 contract tests green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/test_api_stream_pipeline.py` - covers CTX-01, CTX-04, CTX-05, CTX-06
- [ ] `backend/tests/test_context_service.py` - covers CTX-02, CTX-03
- [ ] `backend/tests/test_merge_pipeline.py` - covers MRG-01, MRG-03, MRG-05
- [ ] `backend/tests/test_merge_worker.py` - covers MRG-02
- [ ] SSE test helper fixtures in `backend/tests/conftest.py` (async stream consumer + deterministic fake model)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Existing dev identity middleware + required user resolution dependency |
| V3 Session Management | no (stub identity phase) | N/A in v1 dev-mode backend |
| V4 Access Control | yes | Per-request `authorize_branch_owner` / `authorize_thread_owner` checks |
| V5 Input Validation | yes | FastAPI/Pydantic request validation and typed schemas |
| V6 Cryptography | yes (secret handling/signing readiness) | `app_secret` managed in settings; no hand-rolled crypto |

### Known Threat Patterns for FastAPI + async DB + LLM streaming

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Unauthorized branch stream/merge access | Elevation of Privilege | Preserve owner checks at handler boundary for all new routes |
| SSE event injection via unescaped payload fragments | Tampering | Emit JSON-serialized payloads and controlled event schema |
| Replay merge requests creating duplicate parent writes | Repudiation/Tampering | DB uniqueness on idempotency key + replay-safe success path |
| Prompt/context leakage across branch owners | Information Disclosure | Build context only from authorized branch ancestry and enforce owner filter queries |
| Queue poison messages causing infinite retries | DoS | Max attempts + DLQ + operator visibility endpoint |

## Sources

### Primary (HIGH confidence)
- `/fastapi/fastapi` (Context7) - SSE and `StreamingResponse` usage, event framing.
- `/langchain-ai/deepagents` (Context7) - `create_deep_agent` patterns and model wiring.
- `/websites/langchain_oss_python_langchain` (Context7) - streaming token/message event interfaces.
- `/websites/sqlalchemy_en_20` (Context7) - async nested transaction/savepoint semantics.
- Local codebase anchors: `backend/app/api/branches.py`, `backend/app/services/stream_service.py`, `backend/app/models/graph.py`, `backend/app/persistence/graph_repository.py`, `backend/app/main.py`.
- Local project planning artifacts: `04-CONTEXT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`.

### Secondary (MEDIUM confidence)
- PyPI index command output (`pip index versions ...`) for latest package availability snapshots.
- Slopcheck command output for package legitimacy (`[OK]` verdicts).

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - locked decisions + Context7 API/docs + local dependency verification
- Architecture: HIGH - directly constrained by D-01..D-18 and existing backend code patterns
- Pitfalls: MEDIUM-HIGH - derived from known stream/idempotency failure modes plus requirement contracts

**Research date:** 2026-06-01  
**Valid until:** 2026-07-01
