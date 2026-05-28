---
phase: 2
slug: persistence-layer-graph-schema
status: draft
nyquist_compliant: false
wave_0_complete: true
created: 2026-05-10
research_refresh: 2026-05-10
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x + pytest-asyncio |
| **Config file** | `backend/pyproject.toml` (`[tool.pytest.ini_options]`) |
| **Quick run command** | `cd backend && uv run pytest tests/test_health.py -q` |
| **Full suite command** | `cd backend && uv run pytest` |
| **Estimated runtime** | ~5–30 seconds (depends on integration tests hitting Postgres) |

---

## Sampling Rate

- **After every task commit:** `uv run pytest` scoped to the files touched in that task where possible
- **After every plan wave:** Full `uv run pytest`
- **Before `/gsd-verify-work`:** Full suite green + `uv run alembic upgrade head` on a fresh database (migration smoke)
- **Max feedback latency:** 60 seconds for quick loop; integration suite may exceed when Docker Postgres is cold

**Research refresh (`--research`):** `02-RESEARCH.md` now locks **sync Alembic `env.py`** vs **async runtime engine** and recommends **Postgres-backed** tests for `LTREE` (optional `RUN_DB_INTEGRATION=1` / markers). Validation rows below unchanged; executors follow RESEARCH for fixture gating.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 02-01 | 1 | DATA-01, DATA-02 | T-2-01 | N/A (DDL) | integration + grep | `uv run pytest tests/test_graph_schema.py -q` | ⬜ | ⬜ pending |
| 02-01-02 | 02-01 | 1 | DATA-02 | T-2-01 | N/A | CLI | `uv run alembic upgrade head` | ⬜ | ⬜ pending |
| 02-02-01 | 02-02 | 2 | DATA-03 | T-2-02 | TX boundaries | integration | `uv run pytest tests/test_graph_dao.py::test_rollback -q` | ⬜ | ⬜ pending |
| 02-02-02 | 02-02 | 2 | DATA-04 | T-2-03 | Parameterized SQL | unit + integration | `uv run pytest tests/test_branch_cursor.py -q` | ⬜ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `backend/tests/conftest.py` — exists from Phase 1; extend for async engine/session fixtures as needed
- [x] `pytest` / `pytest-asyncio` — present in `pyproject.toml`

*Existing infrastructure covers baseline; Phase 2 adds graph-specific test modules.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| None planned | — | All behaviors covered by pytest + alembic CLI | — |

*All phase behaviors target automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify in PLAN.md
- [ ] Sampling continuity: no three consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags in verify commands
- [ ] Feedback latency acceptable on developer machine
- [ ] `nyquist_compliant: true` set in frontmatter when phase verifies

**Approval:** pending
