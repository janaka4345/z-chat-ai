---
phase: 1
slug: foundation-build-plumbing
status: draft
nyquist_compliant: false
wave_0_complete: true
created: 2026-05-10
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x (backend), Vitest 4.x (frontend) |
| **Config file** | `backend/pyproject.toml` `[tool.pytest.ini_options]`, `frontend/vite.config.ts` / Vitest defaults |
| **Quick run command** | `cd backend && uv run pytest -q` · `cd frontend && pnpm exec vitest run` |
| **Full suite command** | `cd backend && uv run pytest` · `cd frontend && pnpm test` |
| **Estimated runtime** | ~25 seconds combined |

---

## Sampling Rate

- **After every task commit:** Run the quick command for the subsystem touched (backend OR frontend); if both touched, run both.
- **After every plan wave:** Run both full suite commands.
- **Before `/gsd-verify-work`:** Full suite must be green on both sides.
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 1-01-T1 | 01-01 | 1 | FOUND-03 | T-01 | No secrets in health response | unit | `uv run pytest -q` | ⬜ W0 | ⬜ pending |
| 1-01-T2 | 01-01 | 1 | FOUND-05 | T-02 | Settings never log secret values | unit | `uv run pytest -q` | ⬜ W0 | ⬜ pending |
| 1-01-Tn | 01-01 | 1 | FOUND-06/07 | — | N/A | unit | `uv run pytest -q` | ⬜ W0 | ⬜ pending |
| 1-02-T1 | 01-02 | 1 | FOUND-01 | — | N/A | unit | `pnpm exec vitest run` | ⬜ W0 | ⬜ pending |
| 1-02-T2 | 01-02 | 1 | FOUND-02 | — | N/A | unit | `pnpm exec vitest run` | ⬜ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `frontend/package.json` — Vitest already declared
- [x] `backend/pyproject.toml` — pytest/httpx intent per STACK
- [ ] `backend/tests/conftest.py` — add if shared fixtures required by plans

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Layout skeleton matches DESIGN visually | FOUND-01 / ROADMAP SC1 | Color/spacing judgment | Run `pnpm dev`, open `/`, confirm three regions, Manrope/Fraunces/teal accent per DESIGN.md |

---

## Validation Sign-Off

- [ ] All tasks have `<verify>` with non-trivial commands
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags in plan verify steps
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter after execution

**Approval:** pending
