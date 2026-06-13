---
phase: 06-observability-eval-private-alpha-release
plan: "05"
subsystem: infra
tags: [docker, compose, caddy, tanstack-start, srvx, production]

requires:
  - phase: 01-foundation-build-plumbing
    provides: Dev postgres compose pattern and backend package layout
provides:
  - Production backend and frontend Docker images
  - docker-compose.prod.yml with postgres → migrate → backend → frontend → Caddy
  - .env.prod.example secret template
affects: [06-06, deploy, REL-02, REL-03, REL-04]

tech-stack:
  added: [srvx]
  patterns:
    - "Postgres password sourced from env_file on postgres service (not compose interpolation)"
    - "TanStack Start SSR served via srvx --prod -s dist/client dist/server/server.js"
    - "One-shot migrate service with service_completed_successfully before backend"

key-files:
  created:
    - backend/Dockerfile
    - backend/.dockerignore
    - frontend/Dockerfile
    - frontend/.dockerignore
    - docker-compose.prod.yml
    - Caddyfile
    - .env.prod.example
  modified:
    - frontend/package.json
    - frontend/pnpm-lock.yaml
    - .gitignore

key-decisions:
  - "Frontend production entry uses srvx because dist/server/server.js exports a fetch handler only"
  - "Runtime image uses pnpm install --prod + dist copy (not full node_modules copy from builder)"
  - "Caddy routes /metrics* to backend to follow FastAPI mount trailing-slash redirect"

patterns-established:
  - "Prod stack isolated in docker-compose.prod.yml; dev docker-compose.yml unchanged (D-25)"

requirements-completed: [REL-02, REL-03, REL-04]

duration: 45min
completed: 2026-06-07
---

# Phase 06 Plan 05 Summary

**Production Docker images and compose stack with Caddy reverse proxy — local smoke passes healthz, metrics, and frontend SSR.**

## Performance

- **Duration:** ~45 min (including Docker build iterations)
- **Tasks:** 3/3 (human-verify smoke completed inline)
- **Files modified:** 10

## Accomplishments

- Multi-stage **backend** image: Python 3.13, uv lockfile, non-root `appuser`, uvicorn on 8000
- Multi-stage **frontend** image: pnpm build + **srvx** production server for TanStack Start SSR
- **docker-compose.prod.yml**: postgres (pg18) → migrate one-shot → backend → frontend → Caddy on :80
- **.env.prod.example** documents DATABASE_URL, APP_SECRET, OPENAI_API_KEY, FF_PRIVATE_ALPHA, optional SENTRY_DSN
- Local smoke: `curl http://localhost/healthz` → ok, `/metrics/` exposes `zchat_*`, `/` → 200 via Caddy

## Task Commits

1. **Task 1: Dockerfiles** - `317d11b` (feat(06-05): add production Dockerfiles for backend and frontend)
2. **Task 2: Compose + Caddy + env** - `4d57ec2` (feat(06-05): add prod compose stack, Caddy proxy, env template)
3. **Task 3 fixes + srvx** - (pending commit below)

## Deviations

1. **Frontend entry path:** TanStack Start v8 emits `dist/server/server.js` (not `.output/server/index.mjs`); raw `node server.js` exits immediately — fixed with `srvx` per hosting docs
2. **Postgres password:** Compose `${POSTGRES_PASSWORD}` interpolation ignored `.env.prod`; postgres service now uses `env_file: .env.prod` directly
3. **Metrics route:** Caddy uses `/metrics*` to proxy backend mount redirect

## Self-Check: PASSED

- `docker build -f backend/Dockerfile backend` ✓
- `docker build -f frontend/Dockerfile frontend` ✓
- `docker compose -f docker-compose.prod.yml config` ✓
- Smoke: healthz, metrics, frontend 200 ✓
