---
phase: 5
slug: canvas-ui-shell-topology-navigation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-03
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.1.5 + @testing-library/react ^16.3.0 |
| **Config file** | `frontend/vite.config.ts` (`test.environment: jsdom`, `setupFiles: ['./src/test/setup.ts']`) |
| **Quick run command** | `cd frontend && pnpm vitest run src/features/canvas` |
| **Full suite command** | `cd frontend && pnpm test` |
| **Estimated runtime** | ~25 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run src/features/canvas/<changed>.test.ts -x` (from `frontend/`)
- **After every plan wave:** Run `cd frontend && pnpm test`
- **Before `/gsd-verify-work`:** Full frontend suite green + roadmap render-count test passing
- **Max feedback latency:** 40 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 05-01 | 0 | CAN-* (read API) | T-05-01 | Owner authz on new GET routes | integration | `uv run pytest backend/tests/test_api_read_routes.py -q` | ❌ W0 | ⬜ pending |
| 05-02-01 | 05-02 | 1 | CAN-01, CAN-02 | T-05-02 | Responsive shell landmarks | component | `pnpm vitest run src/features/canvas/shell.test.tsx -x` | ❌ W0 | ⬜ pending |
| 05-03-01 | 05-03 | 2 | CAN-03, CAN-04 | T-05-03 | Viewport cull + depth collapse | unit | `pnpm vitest run src/features/canvas/branch-canvas.test.tsx -x` | ❌ W0 | ⬜ pending |
| 05-03-02 | 05-03 | 2 | CAN-07 | T-05-04 | Navigation ≤2 interactions | unit | `pnpm vitest run src/features/canvas/navigation.test.ts -x` | ❌ W0 | ⬜ pending |
| 05-04-01 | 05-04 | 3 | CAN-05, CAN-08, D-22 | T-05-05 | SSE + composer keyboard | unit | `pnpm vitest run src/features/canvas/composer.test.tsx src/lib/api-client.stream.test.ts -x` | ❌ W0 | ⬜ pending |
| 05-04-02 | 05-04 | 3 | CAN-06, D-09..D-12 | T-05-06 | Fork disabled while streaming | unit | `pnpm vitest run src/features/canvas/fork-affordance.test.tsx -x` | ❌ W0 | ⬜ pending |
| 05-05-01 | 05-05 | 4 | MRG-04 | T-05-07 | Merge poll + DLQ banner | unit | `pnpm vitest run src/features/canvas/use-merge-poll.test.ts -x` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `frontend/src/features/canvas/` test fixtures (`buildSyntheticBranchTree`)
- [ ] `branch-canvas.test.tsx` — render-count assertion (roadmap criterion 3)
- [ ] `depth-collapse.test.ts` — pure function coverage
- [ ] `api-client` SSE reader + tests (mirror backend `consume_sse`)
- [ ] Backend read routes + `backend/tests/test_api_read_routes.py`
- [ ] Optional: `@testing-library/user-event` for keyboard composer tests

---

## Manual / UAT

| Req ID | Behavior | Verification |
|--------|----------|--------------|
| CAN-01/02 | Responsive drawer/sheet at breakpoints | UAT matrix in `05-UAT.md` |
| CAN-09 | Landmarks + focus order | Manual keyboard walkthrough |
