---
phase: 06-observability-eval-private-alpha-release
plan: "06"
subsystem: docs
tags: [deploy, runbook, observability, rollback, rel-05]

requires:
  - phase: 06-observability-eval-private-alpha-release
    provides: Production Docker stack from 06-05 (compose, Caddy, srvx frontend)
provides:
  - VPS deploy runbook at docs/deploy.md
  - README production deployment pointer and smoke one-liner
  - Backend README observability and operator command reference
affects: [private-alpha, ops, REL-05]

tech-stack:
  added: []
  patterns:
    - "Deploy docs reference actual prod artifacts (docker-compose.prod.yml, Caddyfile, .env.prod.example, srvx Dockerfile)"
    - "Rollback documents redeploy-first; alembic downgrade -1 only when migration applied"

key-files:
  created:
    - docs/deploy.md
  modified:
    - README.md
    - backend/README.md

key-decisions:
  - "Runbook documents Phase 6 has no new Alembic revision — rollback is redeploy-only by default"
  - "Observability field list and zchat_* counters duplicated in backend README for operator discoverability"

patterns-established:
  - "Production docs live in docs/deploy.md; root README links with smoke one-liner only"

requirements-completed: [REL-05]

duration: 15min
completed: 2026-06-07
---

# Phase 06 Plan 06 Summary

**VPS deploy runbook with prod smoke, observability/eval operator commands, and manual rollback — README points operators to docs/deploy.md.**

## Performance

- **Duration:** ~15 min
- **Tasks:** 2/2
- **Files modified:** 3

## Accomplishments

- **`docs/deploy.md`**: First-time VPS bring-up, `.env.prod` placement at repo root, compose stack order (postgres → migrate → backend → frontend → Caddy), health checks, TLS note, observability grep/scrape, eval commands, rollback (image pin + conditional `alembic downgrade -1`), `FF_PRIVATE_ALPHA`
- **`README.md`**: Production deployment section links `docs/deploy.md`, prod smoke one-liner, dev compose reminder (D-25)
- **`backend/README.md`**: Access log fields, Prometheus counter table, golden-path pytest command, `FF_PRIVATE_ALPHA` and `SENTRY_DSN`

## Task Commits

1. **Task 1: Write docs/deploy.md VPS runbook** - `0ca98db` (docs)
2. **Task 2: README production section and backend operator commands** - `7946f27` (docs)

## Decisions Made

- Documented 06-05 deviations inline: postgres `env_file`, Caddy `/metrics*` proxy, frontend srvx production entry
- Phase 6 no-schema rollback path emphasized to avoid unnecessary Alembic downgrade on alpha VPS

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `gsd-sdk` CLI unavailable on host — STATE/ROADMAP/REQUIREMENTS updated manually per executor protocol

## Self-Check: PASSED

- `docs/deploy.md` exists ✓
- Commits `0ca98db`, `7946f27` in git log ✓
- grep: `docker-compose.prod.yml`, `rollback`, `alembic` in deploy.md ✓
- grep: `docs/deploy.md`, `docker-compose.prod.yml` in README.md ✓
- grep: `eval.summarization` in backend/README.md ✓

---
*Phase: 06-observability-eval-private-alpha-release*
*Completed: 2026-06-07*
