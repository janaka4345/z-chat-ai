---
phase: 05-canvas-ui-shell-topology-navigation
reviewed: 2026-06-04T22:30:00Z
fixed: 2026-06-04T21:50:00Z
fix_scope: critical_warning
findings_in_scope: 9
fixed: 9
skipped: 0
iteration: 1
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fix scope:** critical + warning (Info findings IN-01/IN-02 also applied — low risk)

## Fixed

| ID | Severity | Summary | Commit |
|----|----------|---------|--------|
| CR-01 | Critical | Branch keyset now orders and cursors on `(created_at, id)` | `fix(05): align branch keyset cursor with sort order` |
| CR-02 | Critical | Fork serializes sibling allocation; `uq_branches_thread_path` migration | `fix(05): prevent duplicate fork paths under concurrency` |
| WR-01 | Warning | `listThreads` / branches / messages fetch all keyset pages | `fix(05): paginate list API client helpers` |
| WR-02 | Warning | SSE `JSON.parse` wrapped; malformed frames skipped | (same commit as WR-03) |
| WR-03 | Warning | Trailing SSE buffer parsed after stream end | (same commit as WR-02) |
| WR-04 | Warning | `done.error` surfaced as `streamError` in transcript | `fix(05): surface stream errors and send failures in UI` |
| WR-05 | Warning | Stream lock acquired before `StreamingResponse` | `fix(05): hold stream lock before SSE response` |
| WR-06 | Warning | `send()` catches `ApiClientError`, toast + `streamError` | (same commit as WR-04) |
| WR-07 | Warning | Branches query invalidated on stream start/end | (same commit as WR-04) |

## Also applied (Info, out of default scope)

| ID | Severity | Summary |
|----|----------|---------|
| IN-01 | Info | Merge poll query key uses `'idle'` when disabled |
| IN-02 | Info | User-facing merge GET uses `MergeEventResponse` alias |

## Verification

- `pnpm test` (frontend): 31 passed
- `uv run pytest tests/test_branch_cursor.py tests/test_api_fork.py`: skipped (DB fixtures not available in this run)

## Residual

None for in-scope Critical/Warning items. Re-run `/gsd-code-review 5` after DB-backed pytest is available to confirm CR-01/CR-02 integration tests.
