---
phase: 3
slug: identity-ownership-branch-fork-api
status: verified
threats_open: 0
asvs_level: 1
created: 2026-05-31
---

# Phase 3 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Client → API | `X-User-Id` header is untrusted; ownership enforced server-side | UUID user identity |
| Handler → Postgres | ORM/SQLAlchemy only; fork idempotency via DB `UNIQUE` | Graph rows, fork_events |
| API → audit logs | 403 authz denials logged as structured JSON without secrets | user/resource IDs, route, request_id |
| Frontend → backend | `X-User-Id` from `VITE_DEV_USER_ID` only (public env) | Dev user UUID |
| Developer machine → Postgres | Alembic versioned DDL scripts only | Schema migrations |
| Logs | Application logs must not emit full connection strings or `APP_SECRET` | Operational metadata only |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation | Status |
|-----------|----------|-----------|-------------|------------|--------|
| T-03-01 | S | `get_current_user` | accept | Dev stub only; no session tokens in Phase 3 (OAuth deferred) | closed |
| T-03-02 | I | Alembic 0002 | mitigate | Hand-written `op.create_table` / `op.add_column`; no dynamic SQL from user input | closed |
| T-03-03 | I | Settings | mitigate | Pydantic `UUID` on `DEV_USER_ID`; invalid UUID rejected in dependency | closed |
| T-03-04 | E | All graph routes / authz sweep | mitigate | `authorize_*` compares `thread.owner_id` to `current_user.id`; parametrized authz tests | closed |
| T-03-05 | E | Fork endpoint | mitigate | 403 + audit on owner mismatch; 409 stream lock; 422 non-forkable role | closed |
| T-03-06 | T | Concurrent fork | mitigate | `UNIQUE (owner_id, source_branch_id, source_message_id, client_request_id)` + `IntegrityError` replay | closed |
| T-03-07 | I | Fork request body | mitigate | Pydantic required fields; UUID type validation for `source_message_id` | closed |
| T-03-08 | I | Error responses | accept | 403 instead of 404 on wrong owner — intentional anti-enumeration tradeoff | closed |
| T-03-09 | I | Frontend env | mitigate | Zod UUID validation on `VITE_DEV_USER_ID`; no server secrets client-side | closed |
| T-03-SC | T | pip/uv/npm installs | mitigate | No new packages in phase plans; existing lockfile deps only | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

### Verification Evidence (2026-05-31)

| Threat ID | Evidence |
|-----------|----------|
| T-03-01 | `backend/app/auth/dependencies.py:18-37` — header/env/default resolution; no session/JWT/OAuth. `backend/app/main.py:118-120` — dev probe only. |
| T-03-02 | `backend/alembic/versions/0002_messages_fork_stream.py:16-92` — static `op.add_column` / `op.create_table` / `UniqueConstraint`; no `op.execute` with user input. |
| T-03-03 | `backend/app/settings.py:25-29` — `dev_user_id: UUID \| None`; `backend/app/auth/dependencies.py:29-35` — `UUID(raw)` + `validation_error` on malformed header. `backend/tests/test_identity.py:52-63`. |
| T-03-04 | `backend/app/auth/authorization.py:43-92` — owner checks + `emit_authz_denied`. `backend/app/api/branches.py:39-44,72-77,101-106,123-128`. `backend/tests/test_api_authz.py:43-104` — parametrized graph routes incl. stream start/end. |
| T-03-05 | Owner: `authorize_branch_owner` + audit (`authorization.py:82-91`). Stream: `graph_repository.py:183-184` → `stream_lock_active` (`exceptions.py:39-53`); `test_api_fork.py:72-96`. Role: `graph_repository.py:200-203` → `fork_target_not_forkable`; `test_api_fork.py:144-163`. |
| T-03-06 | `0002_messages_fork_stream.py:85-91`, `models/graph.py:111-117`, `graph_repository.py:238-246` (`IntegrityError` replay); `test_api_fork.py:100-139`. |
| T-03-07 | `schemas/branches.py:21-23` — `source_message_id: uuid.UUID`, `client_request_id` required; FastAPI/Pydantic 422 on missing fields (`test_api_fork.py:167-178`). |
| T-03-08 | `authorization.py:51-52,79-80` — missing resource returns `forbidden()` (403), not 404. |
| T-03-09 | `frontend/src/env.ts:17` — `z.string().uuid()`; `frontend/src/lib/api-client.ts:15-17` — only `VITE_DEV_USER_ID`; no `VITE_*` secret keys in client schema. `api-client.test.ts`. |
| T-03-SC | `03-01-PLAN.md`, `03-02-PLAN.md`, `03-03-PLAN.md` threat_model: no new packages; phase code uses existing FastAPI/SQLAlchemy/Pydantic/Zod stack only. |

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-01 | Phase 3 uses dev identity (`X-User-Id` / `DEV_USER_ID` / default UUID). No session tokens, JWT, or OAuth until a later phase. Server-side ownership checks are in place for mechanical OAuth swap. | gsd-security-auditor | 2026-05-31 |
| AR-03-02 | T-03-08 | Wrong-owner and missing-resource paths return HTTP 403 (`FORBIDDEN`) instead of 404 to reduce resource enumeration. CEO-locked anti-enumeration tradeoff. | gsd-security-auditor | 2026-05-31 |

---

## Unregistered Flags

None. SUMMARY files for 03-01, 03-02, and 03-03 contain no `## Threat Flags` sections.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-05-31 | 10 | 10 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-05-31
