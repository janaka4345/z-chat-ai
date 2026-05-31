---
phase: 3
slug: identity-ownership-branch-fork-api
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-30
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest ≥8.3 + pytest-asyncio ≥0.25 + httpx ≥0.28 |
| **Config file** | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| **Quick run command** | `cd backend && uv run pytest tests/test_health.py tests/test_api_authz.py -q` |
| **Full suite command** | `cd backend && uv run pytest` |
| **Estimated runtime** | ~30–90 seconds (integration tests with Postgres) |

---

## Sampling Rate

- **After every task commit:** Run scoped `cd backend && uv run pytest tests/test_api_<area>.py -q`
- **After every plan wave:** Run `cd backend && uv run pytest`
- **Before `/gsd-verify-work`:** Full suite green + `cd backend && uv run alembic upgrade head` on empty DB
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | IDEN-01, BRAN-01 | T-03-01 | User resolved from header/env/default | unit | `uv run pytest tests/test_identity.py::test_current_user_resolution -x` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | DATA (schema) | — | Migration applies cleanly | smoke | `cd backend && uv run alembic upgrade head` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 2 | IDEN-02, IDEN-03 | T-03-04 | authorize_* + fork_from_message | unit/smoke | `uv run python -c "from app.main import app; ..."` | ❌ W0 | ⬜ pending |
| 03-02-02 | 02 | 2 | BRAN-01 | — | POST /api/v1/threads 201 | smoke | `uv run python -c "from app.main import app; ..."` | ❌ W0 | ⬜ pending |
| 03-03-01 | 03 | 3 | IDEN-02, IDEN-03 | T-03-04 | 403 + audit on wrong owner (incl. stream/end) | contract | `uv run pytest tests/test_api_authz.py -x` | ❌ W0 | ⬜ pending |
| 03-03-02 | 03 | 3 | BRAN-01 | — | Thread + empty root branch | integration | `uv run pytest tests/test_api_threads.py::test_create_thread_empty -x` | ❌ W0 | ⬜ pending |
| 03-03-03 | 03 | 3 | BRAN-02, BRAN-04 | — | Fork records lineage | integration | `uv run pytest tests/test_api_fork.py::test_fork_assistant_message -x` | ❌ W0 | ⬜ pending |
| 03-03-04 | 03 | 3 | BRAN-03 | T-03-05 | Stream lock → 409 | integration | `uv run pytest tests/test_api_fork.py::test_fork_stream_lock -x` | ❌ W0 | ⬜ pending |
| 03-03-05 | 03 | 3 | BRAN-05 | T-03-06 | Concurrent idempotent fork | integration | `uv run pytest tests/test_api_fork.py::test_concurrent_fork_idempotent -x` | ❌ W0 | ⬜ pending |
| 03-03-06 | 03 | 3 | IDEN-04 | — | Frontend attaches X-User-Id | unit | `cd frontend && pnpm test -- src/lib/api-client.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `alembic/versions/0002_messages_fork_stream.py` — messages, fork_events, branch stream columns
- [ ] `[BLOCKING]` plan task: `cd backend && uv run alembic upgrade head`
- [ ] `tests/conftest.py` — TRUNCATE `fork_events`, `messages`
- [ ] `tests/test_identity.py` — header/env/default resolution
- [ ] `tests/test_api_authz.py` — parametrized owner vs non-owner sweep
- [ ] `tests/test_api_threads.py`, `tests/test_api_fork.py` — BRAN paths
- [ ] `frontend/src/lib/api-client.ts` + vitest — IDEN-04 header wiring
- [ ] `app/auth/`, `app/api/`, `app/errors/` packages — greenfield under `backend/app/`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Audit log JSON shape in production logging | IDEN-03 | Log capture not in default pytest | Run fork with wrong owner; inspect stderr for WARNING JSON with request_id, attempted_user_id, owner_id |

*Most phase behaviors have automated verification; audit log field presence may need manual spot-check once.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
