---
phase: 06-observability-eval-private-alpha-release
plan: "04"
subsystem: api
tags: [feature-flags, fastapi, react, private-alpha, security, REL-01]

requires:
  - phase: 06-observability-eval-private-alpha-release
    plan: "01"
    provides: Ungated /healthz, /api/v1/me, /metrics routes for ops when alpha off
provides:
  - FF_PRIVATE_ALPHA server-side router gate with generic 404 envelope
  - Frontend full-page PrivateAlphaGate bootstrap UX (D-20)
  - Toggle test matrix and conftest default alpha-on for integration suites
affects: [06-05, 06-06, deploy-verification, docker-compose.prod]

tech-stack:
  added: []
  patterns:
    - "Router-level Depends(require_private_alpha) on gated APIRouter includes"
    - "Bootstrap listThreads 404 renders gate before AppShell mounts"
    - "Integration tests default FF_PRIVATE_ALPHA=1; test_feature_flag.py opts out"

key-files:
  created:
    - backend/app/dependencies/feature_flags.py
    - backend/tests/test_feature_flag.py
    - frontend/src/features/canvas/private-alpha-gate.tsx
    - frontend/src/features/canvas/canvas-home.tsx
    - frontend/src/features/canvas/private-alpha-gate.test.tsx
  modified:
    - backend/app/settings.py
    - backend/app/api/router.py
    - backend/.env.example
    - backend/tests/conftest.py
    - frontend/src/routes/index.tsx
    - frontend/src/features/canvas/history-rail.tsx

key-decisions:
  - "GET /threads gated when alpha off for consistent D-20 bootstrap gate UX"
  - "History rail treats 404 as parent-delegated (noop) vs 403 access-denied UX"

patterns-established:
  - "Pattern: require_private_alpha raises AppError 404 NOT_FOUND — never 403"
  - "Pattern: CanvasHome bootstrap query with retry disabled on 404"

requirements-completed: [REL-01]

duration: 25min
completed: 2026-06-07
---

# Phase 6 Plan 04: FF_PRIVATE_ALPHA Gate Summary

**Server-side router dependency returns generic 404 when FF_PRIVATE_ALPHA=0; frontend bootstrap shows a DESIGN.md-aligned full-page gate instead of a broken canvas shell.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-07T08:45:00Z
- **Completed:** 2026-06-07T08:52:00Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- `require_private_alpha` dependency gates threads, branches, merge-events, and admin routers (D-19).
- Toggle tests verify 404 matrix, ungated health/me/metrics, and alpha-on thread create/list (REL-01).
- `CanvasHome` bootstrap renders `PrivateAlphaGate` on thread-list 404 before `AppShell` mounts (D-20).
- History rail distinguishes 403 forbidden from alpha-gate 404 without refetch loops.

## Task Commits

Each task was committed atomically:

1. **Task 1: Backend feature flag settings, dependency, router gating** — `d5a08a0` (test), `7b6d9cc` (feat)
2. **Task 2: Frontend private-alpha gate page and bootstrap wiring** — `380cf5b` (feat)

## Files Created/Modified

- `backend/app/dependencies/feature_flags.py` — Router dependency raising generic 404
- `backend/app/api/router.py` — Applies gate to gated routers via include_router dependencies
- `backend/tests/test_feature_flag.py` — REL-01 toggle matrix
- `frontend/src/features/canvas/private-alpha-gate.tsx` — Full-page gate (Manrope/Fraunces tokens)
- `frontend/src/features/canvas/canvas-home.tsx` — Bootstrap wrapper for index route
- `frontend/src/features/canvas/history-rail.tsx` — 403 vs 404 handling split

## Decisions Made

- Gated GET /threads alongside POST for consistent bootstrap UX (open question in RESEARCH.md).
- Conftest sets FF_PRIVATE_ALPHA=1 for all modules except test_feature_flag.py.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- Frontend test required `@testing-library/react` cleanup between cases to avoid DOM leakage.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- REL-01 complete; prod compose can set FF_PRIVATE_ALPHA=1 when ready (06-05/06-06).
- Manual smoke: FF_PRIVATE_ALPHA=0 → gate page; =1 → canvas loads.

## Self-Check: PASSED

- FOUND: backend/app/dependencies/feature_flags.py
- FOUND: backend/tests/test_feature_flag.py
- FOUND: frontend/src/features/canvas/private-alpha-gate.tsx
- FOUND: frontend/src/features/canvas/canvas-home.tsx
- FOUND: d5a08a0
- FOUND: 7b6d9cc
- FOUND: 380cf5b

---
*Phase: 06-observability-eval-private-alpha-release*
*Completed: 2026-06-07*
