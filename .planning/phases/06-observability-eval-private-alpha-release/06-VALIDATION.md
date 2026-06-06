---
phase: 6
slug: observability-eval-private-alpha-release
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-06
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x + pytest-asyncio + httpx |
| **Config file** | `backend/pyproject.toml` `[tool.pytest.ini_options]` |
| **Quick run command** | `cd backend && uv run pytest tests/test_golden_path.py tests/test_health.py -x` |
| **Full suite command** | `cd backend && uv run pytest` |
| **Eval command** | `cd backend && uv run python -m eval.summarization` |
| **Estimated runtime** | ~60 seconds (pytest) + ~5 seconds (eval CLI) |

---

## Sampling Rate

- **After every task commit:** Run `cd backend && uv run pytest tests/test_golden_path.py tests/test_health.py -x`
- **After every plan wave:** Run `cd backend && uv run pytest` + `uv run python -m eval.summarization`
- **Before `/gsd-verify-work`:** Full suite + eval CLI must be green; prod compose smoke documented in deploy runbook
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 06-01-01 | 01 | 1 | OBS-01 | T-6-01 | JSON access log per request; no secrets in logs | integration | `uv run pytest tests/test_observability.py -k access_log -x` | ❌ W0 | ⬜ pending |
| 06-01-02 | 01 | 1 | OBS-02 | — | Counter increments at service boundaries | integration | `uv run pytest tests/test_observability.py -k metrics -x` | ❌ W0 | ⬜ pending |
| 06-01-03 | 01 | 1 | OBS-03 | T-6-02 | Unhandled exception logs ERROR + counter; Sentry optional | integration | `uv run pytest tests/test_observability.py -k unhandled -x` | ❌ W0 | ⬜ pending |
| 06-02-01 | 02 | 2 | OBS-04 | — | Eval corpus pass/fail report written | smoke/CLI | `uv run python -m eval.summarization` | ❌ W0 | ⬜ pending |
| 06-03-01 | 03 | 2 | OBS-05 | — | Golden-path four scenarios | integration | `uv run pytest tests/test_golden_path.py -x` | ❌ W0 | ⬜ pending |
| 06-04-01 | 04 | 3 | REL-01 | T-6-03 | FF_PRIVATE_ALPHA toggle 404/200 | integration | `uv run pytest tests/test_feature_flag.py -x` | ❌ W0 | ⬜ pending |
| 06-05-01 | 05 | 3 | REL-02 | — | Backend Dockerfile builds | manual/smoke | `docker build -f backend/Dockerfile backend` | ❌ W0 | ⬜ pending |
| 06-05-02 | 05 | 3 | REL-03 | — | Frontend Dockerfile builds | manual/smoke | `docker build -f frontend/Dockerfile frontend` | ❌ W0 | ⬜ pending |
| 06-05-03 | 05 | 3 | REL-04 | — | Prod compose up | manual/smoke | `docker compose -f docker-compose.prod.yml up --build -d` | ❌ W0 | ⬜ pending |
| 06-06-01 | 06 | 4 | REL-05 | — | Runbook completeness | manual | Review `docs/deploy.md` checklist | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/app/observability/logging.py` — JsonFormatter + access logger wiring
- [ ] `backend/app/observability/metrics.py` — Counter definitions
- [ ] `backend/app/dependencies/feature_flags.py` — `require_private_alpha`
- [ ] `backend/tests/test_golden_path.py` — OBS-05 scenarios
- [ ] `backend/tests/test_feature_flag.py` — REL-01 toggle matrix
- [ ] `backend/tests/test_observability.py` — OBS-01/03 focused tests
- [ ] `backend/eval/summarization/` package + corpus fixtures
- [ ] `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`
- [ ] `docs/deploy.md`, `.env.prod.example`
- [ ] `prometheus-client`, `sentry-sdk` in `backend/pyproject.toml`
- [ ] `frontend/src/features/canvas/private-alpha-gate.tsx` — D-20 gate page

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Prod compose full stack smoke | REL-04 | Docker build + multi-service orchestration | `docker compose -f docker-compose.prod.yml up --build -d`; curl healthz, metrics, frontend |
| Deploy runbook walkthrough | REL-05 | Operator documentation review | Follow `docs/deploy.md` checklist on clean VPS or local prod smoke |
| Backend/frontend image build | REL-02, REL-03 | Container build not in pytest | `docker build` both Dockerfiles; verify CMD starts |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
