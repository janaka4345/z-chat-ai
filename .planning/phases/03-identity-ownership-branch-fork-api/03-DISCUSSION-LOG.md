# Phase 3: Identity, Ownership & Branch/Fork API - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-30
**Phase:** 3-Identity, Ownership & Branch/Fork API
**Areas discussed:** Dev identity contract, Message identity for forks, Stream-lock placeholder, Fork idempotency storage, 403 audit trail, API error envelope

---

## Dev identity contract

| Option | Description | Selected |
|--------|-------------|----------|
| Env-only | Single `DEV_USER_ID`; no header override | |
| Header with env fallback | `X-User-Id` when present, else `DEV_USER_ID` | ✓ |
| Header required | Missing header → 401 | |

| Option | Description | Selected |
|--------|-------------|----------|
| 401 when missing | Strict boot / request failure | |
| Built-in default UUID | Documented fallback when env+header absent | ✓ |
| Strict flag | 401 only when `STRICT_IDENTITY=1` | |

| Option | Description | Selected |
|--------|-------------|----------|
| Client header | `VITE_DEV_USER_ID` → `X-User-Id` on fetch | ✓ |
| Server/BFF proxy | Start server route injects header | |
| Backend-only Phase 3 | Defer frontend wiring | |

| Option | Description | Selected |
|--------|-------------|----------|
| Full authz sweep | Wrong owner UUID → 403 + audit | ✓ |
| Any UUID accepted | Multi-dev-user local testing | |
| Strict flag only | Same as full sweep under flag | |

**User's choice:** 2, 2, 1, 1 (header+env, default UUID fallback, client header, full authz)

---

## Message identity for forks

| Option | Description | Selected |
|--------|-------------|----------|
| `messages` table | UUID PK, branch FK, role, content | ✓ |
| JSON on `branches` | Embedded message array | |
| No persistence | Client-only opaque IDs | |

| Option | Description | Selected |
|--------|-------------|----------|
| Assistant only | User messages not forkable | |
| Any role | User or assistant | |
| Assistant + system | User excluded | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Empty transcript | Zero messages until Phase 4 | ✓ |
| Seed system row | Welcome message | |
| Optional initial user message | In create-thread body | |

| Option | Description | Selected |
|--------|-------------|----------|
| UUID | API + DB message IDs | ✓ |
| Bigint | Sequential IDs | |
| String | Opaque client IDs | |

**User's choice:** 1, 3, 1, 1

---

## Stream-lock placeholder

| Option | Description | Selected |
|--------|-------------|----------|
| `is_streaming` boolean | Column on `branches` | ✓ |
| `stream_sessions` table | Heartbeat/TTL rows | |
| In-memory only | Non-durable Phase 3 | |

| Option | Description | Selected |
|--------|-------------|----------|
| Internal/test endpoints | Dev-only start/end | |
| Repository hooks only | DB fixtures in tests | |
| Public stub routes | Same routes Phase 4 reuses | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Minimal 409 | `code` + message + branch_id | |
| Generic conflict | Short message only | |
| Rich UX payload | `stream_started_at` + hint text | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Fork only | Lock checked on fork | |
| Fork + merge | Merge also blocked | ✓ |
| All branch writes | Any mutation → 409 | |

**User's choice:** 1, 3, 3, 2

---

## Fork idempotency storage

| Option | Description | Selected |
|--------|-------------|----------|
| `fork_events` table | Unique triple (+ owner) | ✓ |
| Extend `edges` | Metadata on edge row | |
| Global client_request_id | Weaker semantics | |

| Option | Description | Selected |
|--------|-------------|----------|
| 200 same body | True idempotent replay | |
| 409 already exists | Conflict response | |
| 200 + `existing: true` | Flag on replay | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Required in body | Missing → 422 | ✓ |
| Optional | Server generates UUID | |
| Idempotency-Key header | HTTP-standard | |

| Option | Description | Selected |
|--------|-------------|----------|
| Include owner_id | Unique scope per owner | ✓ |
| Triple only | Single-user v1 | |
| Strict flag | Owner in constraint when strict | |

**User's choice:** 1, 3, 1, 1

---

## 403 audit trail

**User's choice:** "Use your best judgement" (Claude discretion)

**Resolved as:**
- Structured JSON log only (no Postgres `audit_logs` table in Phase 3)
- Log every 403 on graph endpoints in this phase
- Fields: `request_id`, `attempted_user_id`, `owner_id`, `resource_type`, `resource_id`, `route`, `outcome`, `timestamp`
- Log level: `WARNING`

---

## API error envelope

**User's choice:** "Use your best judgement" (Claude discretion)

**Resolved as:**
- Uniform `{ "code", "message", "details" }` for 403/409/422
- Document standard `code` strings; stream-lock populates `details` per D-11
- FastAPI shared exception handlers in `backend/app/`

---

## Claude's Discretion

Areas 5–6 resolved without user picks. Additional discretion noted in CONTEXT.md (route prefixes, default UUID constant, handler module layout).

## Deferred Ideas

- `audit_logs` table → Phase 6
- RFC7807 Problem Details → future if needed
- Real SSE → Phase 4
