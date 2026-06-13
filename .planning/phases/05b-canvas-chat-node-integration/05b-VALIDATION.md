---
phase: 5b
slug: canvas-chat-node-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-13
---

# Phase 5b — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.1.5 (frontend), pytest (backend Wave 0) |
| **Config file** | `frontend/vite.config.ts` (`test.environment: jsdom`) |
| **Quick run command** | `cd frontend && pnpm test` |
| **Full suite command** | `cd frontend && pnpm test` + `cd backend && uv run pytest tests/test_api_read_routes.py -x` |
| **Estimated runtime** | ~45 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd frontend && pnpm test` (affected tests)
- **After every plan wave:** Frontend full Vitest + backend `test_api_read_routes.py`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05b-01-01 | 01 | 0 | CAN5B-01 | — | N/A | integration | `uv run pytest tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id -x` | ❌ W0 | ⬜ pending |
| 05b-02-01 | 02 | 1 | CAN5B-02 | — | N/A | unit | `pnpm test chat-graph-layout.test` | ✅ (move) | ⬜ pending |
| 05b-03-01 | 03 | 1 | CAN5B-04 | — | N/A | unit | `pnpm test branch-display.test` | ✅ (move) | ⬜ pending |
| 05b-04-01 | 04 | 2 | CAN5B-08 | — | N/A | component | `pnpm test shell.test` | ✅ (update) | ⬜ pending |
| 05b-05-01 | 05 | 3 | CAN5B-05 | — | N/A | component | `pnpm test` (stream lock) | ✅ | ⬜ pending |
| 05b-07-01 | 07 | 5 | CAN5B-12 | — | N/A | integration | `pnpm test canvas-golden-path.test` | ❌ W5 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id`
- [ ] `frontend/src/features/canvas/chat/__tests__/canvas-golden-path.test.tsx` — CAN5B-12 integration stub

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| fitView on first load | CAN5B-02 | React Flow viewport animation | Open thread with 3+ branches; confirm all nodes visible with 0.2 padding |
| Handle drift after scroll | CAN5B-03 | Visual edge alignment | Long branch; scroll message list; confirm fork edges still anchor to bubbles |
| Mobile active width | CAN5B-10 | Responsive layout | Resize to <768px; active node width ≈ 100vw − 32px; dagre re-layout |
| Multi-fork picker | CAN5B-06 | Interaction UX | Fork port with siblings opens picker; selection jumps to child |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
