# Phase 1: Foundation & Build Plumbing - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in `01-CONTEXT.md` — this log preserves the alternatives considered.

**Date:** 2026-05-10
**Phase:** 1-Foundation & Build Plumbing
**Areas selected:** Phase 1 frontend shell depth, Docker Compose & Postgres, Backend env & startup strictness, Docs & discoverability

---

## Phase 1 frontend shell depth

| Option | Description | Selected |
|--------|-------------|----------|
| Tokens/fonts/CSS only | FOUND-01 alignment without changing home layout into a three-region shell |  |
| Labeled placeholder shell | Visible History · Canvas · Transcript regions; static wireframe; DESIGN typography/colors | ✓ (inferred) |
| Heavier static shell | Pass-7-like chrome with more layout surface before Phase 5 wiring |  |

**User's choice:** All four gray areas were selected for discussion; follow-up interactive questions were **skipped** — selection resolved from ROADMAP success criterion 1 (“layout skeleton with the teal accent, Manrope/Fraunces type stack”) plus FOUND-01 hard requirement.
**Notes:** Canvas topology, virtualization, and API integration remain Phase 5+.

---

## Docker Compose & Postgres

| Option | Description | Selected |
|--------|-------------|----------|
| Postgres-only minimal compose | Single service, named volume, documented `DATABASE_URL`, pin major image | ✓ (inferred) |
| Compose “dev stack” extras | pgAdmin/redis/etc. bundled for convenience |  |

**User's choice:** Inferred from FOUND-07 and deployment posture in PROJECT.md (local Postgres only for v1).
**Notes:** Optional host port override documented for Windows dev machines with conflicting 5432.

---

## Backend env & startup strictness

| Option | Description | Selected |
|--------|-------------|----------|
| Strict DB + secret; optional OpenAI key | Boot requires valid `DATABASE_URL` + app secret; DB ping on startup; OpenAI key warns if missing | ✓ (inferred) |
| Require OpenAI key at boot | Stricter but unnecessary for Phase 1 health/import checks |  |

**User's choice:** Inferred from FOUND-05, FOUND-06/health focus, and ROADMAP success #3 vs #5 (import success without mandating live key).
**Notes:** Implementer picks exact env var names inside settings module.

---

## Docs & discoverability

| Option | Description | Selected |
|--------|-------------|----------|
| Root README canonical + minimal backend README | FOUND-08 satisfied at root; Python workflow hints in `backend/README.md` | ✓ (inferred) |
| Root README only | Single file for all languages |  |

**User's choice:** Inferred from FOUND-08 wording and keeping root README skimmable for polyglot contributors.

---

## Claude's Discretion

- Docker volume label, compose service naming, exact Postgres patch tag within major 16.
- Skeleton layout implementation details (grid/flex, placeholder copy) within DESIGN.md constraints.

## Deferred Ideas

- pgAdmin / Redis in compose — not Phase 1.
- CI workflows — not Phase 1 FOUND scope.
