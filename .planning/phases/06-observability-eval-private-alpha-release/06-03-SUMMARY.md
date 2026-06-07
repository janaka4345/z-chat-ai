---
phase: 06-observability-eval-private-alpha-release
plan: "03"
subsystem: testing
tags: [pytest, httpx, observability, golden-path, prometheus, contract-tests]

requires:
  - phase: 06-observability-eval-private-alpha-release
    plan: "01"
    provides: Structured access logs, zchat_* Prometheus counters, scrape_metric patterns
provides:
  - OBS-05 four-scenario backend golden-path contract suite
  - Shared conftest helpers for metrics deltas and access log capture
affects: [06-04, 06-05, 06-06, deploy-verification]

tech-stack:
  added: []
  patterns:
    - "Golden-path tests inject stub AgentRuntime; no OPENAI_API_KEY required"
    - "Per-scenario before/after metrics delta via scrape_metric"
    - "access_log_records fixture filters by route suffix and outcome"

key-files:
  created:
    - backend/tests/test_golden_path.py
  modified:
    - backend/tests/conftest.py
    - backend/tests/test_observability.py

key-decisions:
  - "Merge worker run_once invoked manually in happy-path test (worker disabled under pytest per main.py)"
  - "Auth forbidden scenario asserts both access log client_error and authz.audit JSON"

patterns-established:
  - "Pattern: _assert_access_log helper matches route suffix + outcome + optional status_code"
  - "Pattern: Golden-path happy flow uses API thread create (not seed) for full create→stream→fork path"

requirements-completed: [OBS-05]

duration: 18min
completed: 2026-06-07
---

# Phase 6 Plan 03: Golden-Path Contract Tests Summary

**Backend API-only golden-path suite with stub AgentRuntime covering happy flow, summarizer fallback, auth 403, and stream-lock 409 — each scenario asserts access log JSON and Prometheus counter deltas.**

## Performance

- **Duration:** ~18 min
- **Started:** 2026-06-07T00:00:00Z
- **Completed:** 2026-06-07T00:18:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- `test_golden_path.py` delivers four D-14 scenarios with deterministic stub LLM runtime (D-13).
- Conftest exports `parse_prometheus_counter`, `scrape_metric`, and `access_log_records` for D-15 assertions.
- Happy path verifies create-thread → stream → fork → child-stream → merge-back with parent `merge_block`.
- Summarizer fallback, auth forbidden (403 + audit), and stream-lock (409) scenarios each assert log + metrics.

## Task Commits

Each task was committed atomically:

1. **Task 1: Test helpers for access logs and metrics deltas** - `08b55d8` (feat)
2. **Task 2: Golden-path four-scenario suite** - `cedb123` (test)

## Files Created/Modified

- `backend/tests/conftest.py` - `parse_prometheus_counter`, `scrape_metric`, `access_log_records` fixture
- `backend/tests/test_observability.py` - imports shared counter parser from conftest
- `backend/tests/test_golden_path.py` - OBS-05 four-scenario contract suite

## Decisions Made

- Happy-path merge applies via manual `MergeQueueWorker.run_once` because lifespan skips worker under `PYTEST_CURRENT_TEST`.
- Auth scenario uses `GET /branches/{id}/messages` with non-owner headers to exercise branch-level authz + access log.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- Local Postgres was not running initially; tests skipped until `docker compose up -d postgres` brought DB online.
- All four scenarios pass in 2.44s with live Postgres.

## User Setup Required

None - tests use existing dev Postgres from `docker-compose.yml` (same as other integration tests).

## Next Phase Readiness

- Plan 06-04 (feature flag) and 06-05/06-06 (Docker/deploy) can reference golden-path as offline CI proof.
- Golden-path suite runnable via `cd backend && uv run pytest tests/test_golden_path.py -x`.

## Self-Check: PASSED

- FOUND: backend/tests/test_golden_path.py
- FOUND: backend/tests/conftest.py (helpers)
- FOUND: 08b55d8, cedb123
- VERIFY: `uv run pytest tests/test_golden_path.py tests/test_health.py -x` — 5 passed

---
*Phase: 06-observability-eval-private-alpha-release*
*Completed: 2026-06-07*
