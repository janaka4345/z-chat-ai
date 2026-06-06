---
phase: 06-observability-eval-private-alpha-release
plan: "01"
subsystem: api
tags: [prometheus, sentry, structured-logging, fastapi, pytest]

requires:
  - phase: 04-ai-streaming-context-merge
    provides: Service boundaries (fork, merge, context) and request_id middleware
  - phase: 03-auth-graph-api
    provides: authz.audit JSON logging pattern and X-User-Id identity
provides:
  - Structured JSON access logs on every HTTP request
  - Prometheus GET /metrics with zchat_* counters
  - Optional Sentry init and global unhandled-exception handler
  - OBS-01/02/03 integration tests
affects: [06-02, 06-03, 06-04, golden-path, deploy]

tech-stack:
  added: [prometheus-client, sentry-sdk[fastapi]]
  patterns:
    - "Access logger emits one json.dumps line per request in middleware finally block"
    - "zchat_* Counter helpers incremented at service boundaries (D-04)"
    - "configure_observability_logging re-enables app loggers after Alembic fileConfig"

key-files:
  created:
    - backend/app/observability/logging.py
    - backend/app/observability/metrics.py
    - backend/app/observability/sentry.py
    - backend/tests/test_observability.py
  modified:
    - backend/app/main.py
    - backend/app/settings.py
    - backend/app/services/fork_service.py
    - backend/app/services/merge_service.py
    - backend/app/services/merge_worker.py
    - backend/app/services/context_service.py
    - backend/app/api/threads.py
    - backend/tests/conftest.py

key-decisions:
  - "Use zchat_ prefix for Prometheus counter names (planner discretion per RESEARCH)"
  - "Access logger uses plain %(message)s formatter; JsonFormatter reserved for ERROR paths"
  - "Re-enable app loggers disabled by Alembic fileConfig via configure_observability_logging"

patterns-established:
  - "Pattern: inc_* helpers in metrics.py called from service/handler boundaries, not middleware-only"
  - "Pattern: ASGITransport(raise_app_exceptions=False) for integration tests expecting HTTP 500 envelopes"

requirements-completed: [OBS-01, OBS-02, OBS-03]

duration: 25min
completed: 2026-06-06
---

# Phase 6 Plan 01: Observability Foundation Summary

**Structured JSON access logs, Prometheus `/metrics` with zchat_* counters, optional Sentry, and global 500 handler wired at service boundaries.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-06T16:52:00Z
- **Completed:** 2026-06-06T17:01:00Z
- **Tasks:** 3
- **Files modified:** 17

## Accomplishments

- Every API request emits one structured JSON access log line with `request_id`, `user_id`, `route`, `method`, `status_code`, `latency_ms`, `outcome`, and `timestamp`.
- `GET /metrics/` exposes Prometheus counters for branches, forks, merges, summarizer fallbacks, and unhandled exceptions.
- Unhandled exceptions log at ERROR with `request_id`, increment `zchat_unhandled_exceptions_total`, and return a generic `INTERNAL_ERROR` JSON envelope.
- Sentry initializes only when `SENTRY_DSN` is set (`traces_sample_rate=0.0`, `send_default_pii=False`).

## Task Commits

Each task was committed atomically:

1. **Task 1: Dependencies, observability modules, settings** - `76cf4b0` (feat)
2. **Task 2: Observability integration tests (TDD — before wiring)** - `efea8a7` (test)
3. **Task 3: Wire middleware, /metrics, Sentry, exception handler, service counters** - `d8ff610` (feat)

## Files Created/Modified

- `backend/app/observability/logging.py` - JsonFormatter, access logger, Alembic logger re-enable
- `backend/app/observability/metrics.py` - eight `zchat_*` counters and `inc_*` helpers
- `backend/app/observability/sentry.py` - env-gated Sentry init
- `backend/app/main.py` - access-log middleware, `/metrics` mount, global Exception handler
- `backend/tests/test_observability.py` - OBS-01/02/03 integration tests

## Decisions Made

- Used `zchat_*` metric prefix per RESEARCH planner discretion.
- Access log lines are pre-serialized JSON strings; ERROR paths use JsonFormatter on root handler.
- Test client uses `raise_app_exceptions=False` so unhandled errors return HTTP 500 envelopes.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Access log double-JSON wrapping**
- **Found during:** Task 3
- **Issue:** JsonFormatter on access logger wrapped already-serialized JSON
- **Fix:** Access handler uses `%(message)s` formatter; JsonFormatter only on root ERROR handler
- **Files modified:** `backend/app/observability/logging.py`
- **Committed in:** `d8ff610`

**2. [Rule 3 - Blocking] Alembic fileConfig disables app loggers**
- **Found during:** Task 3 test verification
- **Issue:** After `alembic upgrade`, `app.main` logger had `disabled=True`; ERROR logs silently dropped
- **Fix:** `_enable_application_loggers()` in `configure_observability_logging()`; autouse pytest fixture restores logging
- **Files modified:** `backend/app/observability/logging.py`, `backend/tests/conftest.py`, `backend/app/main.py`
- **Committed in:** `d8ff610`

**3. [Rule 3 - Blocking] httpx ASGI transport re-raised unhandled exceptions**
- **Found during:** Task 3 unhandled-exception test
- **Issue:** Default `ASGITransport` raised RuntimeError instead of returning 500 response
- **Fix:** `raise_app_exceptions=False` on test transport
- **Files modified:** `backend/tests/conftest.py`
- **Committed in:** `d8ff610`

---

**Total deviations:** 3 auto-fixed (1 bug, 2 blocking)
**Impact on plan:** Required for correct log output and testability; no scope creep.

## Issues Encountered

- Prometheus mount redirects `/metrics` → `/metrics/` (307); tests use trailing slash.
- caplog unreliable with `propagate=False` access logger; tests use dedicated `logging.Handler` capture.

## User Setup Required

None - optional `SENTRY_DSN` documented in `backend/.env.example`.

## Next Phase Readiness

- Plan 06-02 (summarization eval) and 06-03 (golden-path tests) can consume `/metrics/` scrape and access-log patterns.
- Plan 06-04 can rely on ungated `/metrics` per D-18.

## Self-Check: PASSED

- FOUND: backend/app/observability/logging.py
- FOUND: backend/app/observability/metrics.py
- FOUND: backend/tests/test_observability.py
- FOUND: 76cf4b0, efea8a7, d8ff610

---
*Phase: 06-observability-eval-private-alpha-release*
*Completed: 2026-06-06*
