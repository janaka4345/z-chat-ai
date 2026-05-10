# Phase 2: Persistence Layer (Graph Schema) - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-10
**Phase:** 2-Persistence Layer (Graph Schema)
**Areas discussed:** Transcript/messages, DB session style, Branch listing cursor, Primary keys, DAO layout

---

## Transcript / messages

| Option | Description | Selected |
|--------|-------------|----------|
| Four tables only | No messages table in Phase 2; Phase 3 introduces messages when fork API lands. | ✓ |
| Minimal messages | Add minimal messages/branch_messages in Phase 2 for fork FKs. | |
| transcript_events | Append-only event log; fork references event id. | |

**User's choice:** Four tables only  
**Notes:** Aligns with ROADMAP Phase 2 surface; `source_message_id` is explicitly deferred to Phase 3.

---

## DB session style

| Option | Description | Selected |
|--------|-------------|----------|
| Async first | AsyncSession + async engine for FastAPI. | ✓ |
| Sync Session | Sync Session with threadpool / run_sync patterns. | |
| You decide | Agent picks default and documents. | |

**User's choice:** Async first  

---

## Branch listing cursor

| Option | Description | Selected |
|--------|-------------|----------|
| Opaque cursor | Server-issued opaque token for pagination. | |
| Explicit keyset | Documented `after_*` parameters; debuggable. | ✓ |
| Hybrid | Opaque externally, keyset internally. | |

**User's choice:** Explicit keyset  

### Sort stability / tree representation

| Option | Description | Selected |
|--------|-------------|----------|
| (created_at, id) | Chronological creation order. | |
| (updated_at, id) | Most recently touched first. | |
| Tree order | Tree-ordered listing for topology alignment. | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| sibling_index | Integer order among children; no ltree. | |
| materialized_path | String path segments. | |
| PostgreSQL ltree | Native ltree column + extension in migration. | ✓ |

**User's choice:** Tree order with **PostgreSQL `ltree`** (extension in baseline migration).

---

## Primary keys

| Option | Description | Selected |
|--------|-------------|----------|
| UUID all tables | UUID PKs everywhere. | |
| Bigint all tables | Bigint identity everywhere. | |
| Hybrid | UUID for threads; bigint for branches/edges/merge_events. | ✓ |

**User's choice:** Hybrid (UUID threads, bigint graph internals)

---

## DAO layout

| Option | Description | Selected |
|--------|-------------|----------|
| app/db + app/repositories | Flat db + repositories layout. | |
| app/persistence | Single persistence root. | |
| Align future services | Structure mirrors Branch/Merge (etc.) service split. | ✓ |

**User's choice:** Align with future service boundaries  

---

## Claude's Discretion

- Exact submodule names under `services/` or `persistence/`.
- Exact `ltree` column naming and path encoding rules.
- Alembic autogenerate vs hand-written migration workflow.

## Deferred Ideas

- Message / transcript tables and `source_message_id` — Phase 3+.
