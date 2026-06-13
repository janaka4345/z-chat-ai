# Phase 6: Observability, Eval & Private Alpha Release - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-06
**Phase:** 6-Observability, Eval & Private Alpha Release
**Areas discussed:** Logging/counters/alerts, Summarization eval, Golden-path tests, Feature flag gate, Production Docker topology, Deploy runbook

---

## Logging, counters & alerts

| Option | Description | Selected |
|--------|-------------|----------|
| Stdlib JSON access logs + `/metrics` | Extend existing middleware; Prometheus counters at service boundaries; ERROR + optional Sentry | ✓ |
| structlog everywhere | New dependency; richer context binding | |
| Stdout counter events only | No `/metrics` endpoint; grep logs for ops | |

**User's choice:** Claude discretion — recommended defaults
**Notes:** Align with Phase 3 `authz.audit` field names; defer `audit_logs` table.

---

## Summarization eval suite

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed corpus + rule-based pass/fail | In-repo JSON fixtures; deterministic stub model; report to `backend/eval/reports/` | ✓ |
| LLM-as-judge eval | Higher cost; network dependency in CI | |
| Manual spot-check only | No automated baseline | |

**User's choice:** Claude discretion — recommended defaults
**Notes:** Command `uv run python -m eval.summarization`; 8–12 fixtures at planner discretion.

---

## Golden-path contract tests

| Option | Description | Selected |
|--------|-------------|----------|
| Backend httpx + stub AgentRuntime | Four scenarios per OBS-05; log/counter capture in tests | ✓ |
| Full browser E2E | Playwright; out of Phase 6 scope | |
| Curl shell scripts | Harder to maintain; weaker assertions | |

**User's choice:** Claude discretion — recommended defaults

---

## FF_PRIVATE_ALPHA gate

| Option | Description | Selected |
|--------|-------------|----------|
| 404 on branch/thread/admin routes; health/me/metrics open | Router-level dependency; frontend gated bootstrap page | ✓ |
| 403 Forbidden when off | Leaks feature existence | |
| Gate entire API including healthz | Too aggressive for ops | |

**User's choice:** Claude discretion — recommended defaults

---

## Production Docker & VPS topology

| Option | Description | Selected |
|--------|-------------|----------|
| Separate prod compose + Caddy + dual Dockerfiles | `docker-compose.prod.yml`; dev compose unchanged | ✓ |
| Single monolith container | Simpler but fights TanStack Start SSR split | |
| nginx instead of Caddy | More manual TLS on VPS | |

**User's choice:** Claude discretion — recommended defaults

---

## Deploy runbook

| Option | Description | Selected |
|--------|-------------|----------|
| `docs/deploy.md` + README link | Full VPS bring-up, migrate, rollback | ✓ |
| README-only | Gets long; harder to maintain | |
| External wiki | Out of repo; bad for self-hosted solo dev | |

**User's choice:** Claude discretion — recommended defaults

---

## Claude's Discretion

All six gray areas — user replied: "use your best judgement to choose the path forward."

## Deferred Ideas

- `audit_logs` Postgres table
- Merge-queue incident runbook (v2)
- Branch-density load harness (v2)
- Admin merge-event replay (v2)
- Browser E2E golden-path
- GitHub Actions workflow file (document commands only in Phase 6)
