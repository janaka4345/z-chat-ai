---
phase: 4
slug: ai-streaming-context-merge-pipeline
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-01
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest + pytest-asyncio |
| **Config file** | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| **Quick run command** | `uv run pytest backend/tests/test_api_fork.py backend/tests/test_api_authz.py -q` |
| **Full suite command** | `uv run pytest backend/tests -q` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `uv run pytest backend/tests/test_api_fork.py backend/tests/test_api_authz.py -q`
- **After every plan wave:** Run `uv run pytest backend/tests -q`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 45 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01-03 | 04-01 | 1 | CTX-03 | T-04-01 | Schema/settings only; no secrets in logs | unit/integration | `uv run pytest backend/tests/ --collect-only -q` | ❌ W0 | ⬜ pending |
| 04-02-03 | 04-02 | 2 | CTX-01..06 | T-04-02 | Owner authz; JSON SSE; D-04 partial persist | integration | `uv run pytest backend/tests/test_api_stream_pipeline.py -q` | ❌ W0 | ⬜ pending |
| 04-02-01 | 04-02 | 2 | CTX-02, CTX-03 | T-04-03 | Context scoped to authorized branch ancestry | unit | `uv run pytest backend/tests/test_context_service.py -q` | ❌ W0 | ⬜ pending |
| 04-03-01 | 04-03 | 3 | MRG-01, MRG-03, MRG-05 | T-04-04 | Idempotent merge; canonical ordering | integration | `uv run pytest backend/tests/test_merge_pipeline.py -q` | ❌ W0 | ⬜ pending |
| 04-03-02 | 04-03 | 3 | MRG-02, MRG-05 | T-04-05 | Worker canonical order; DLQ at max attempts | integration | `uv run pytest backend/tests/test_merge_worker.py -q` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_api_stream_pipeline.py` — stubs for CTX-01, CTX-04, CTX-05, CTX-06
- [ ] `backend/tests/test_context_service.py` — stubs for CTX-02, CTX-03
- [ ] `backend/tests/test_merge_pipeline.py` — stubs for MRG-01, MRG-03, MRG-05
- [ ] `backend/tests/test_merge_worker.py` — stubs for MRG-02
- [ ] SSE test helper fixtures in `backend/tests/conftest.py` (async stream consumer + deterministic fake model)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live OpenAI token stream | CTX-01 | Requires real API key; tests use stub LLM | Optional smoke: `curl -N -H "X-User-Id: dev" POST /api/v1/branches/{id}/messages` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 45s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
