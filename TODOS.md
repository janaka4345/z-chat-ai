# Deferred work

Captured from engineering review (2026-05-09). All three deferred operational items were completed in the `rc/hardening-and-ops` release candidate.

## 1. Merge-queue incident runbook — **Done**

- **Delivered:** [`docs/runbooks/merge-queue-incident.md`](docs/runbooks/merge-queue-incident.md) covering Prometheus/admin detection signals, exponential retry backoff caps, composite idempotency & SQL JSONB apply guarantees, dry-run/apply safe replay, and write-freeze criteria (`FF_PRIVATE_ALPHA=0`).

## 2. Synthetic branch-density load harness — **Done**

- **Delivered:**
  - Frontend deterministic 30 / 100 / 300 branch layout & depth-collapse Vitest benchmark: [`frontend/src/features/canvas/branch-load-harness.test.ts`](frontend/src/features/canvas/branch-load-harness.test.ts).
  - Backend Postgres 30 / 100 / 300 branch seed & LTREE ancestry latency benchmark: [`backend/scripts/bench_branch_graph.py`](backend/scripts/bench_branch_graph.py).

## 3. Admin merge-event replay tool (safe mode) — **Done**

- **Delivered:** Shared safe-mode replay service (`backend/app/services/merge_replay_service.py`, `dry_run=True` default, explicit scope, merge-block idempotency, structured audit logs), operator CLI (`python -m app.cli.replay_merges`), and `ADMIN_USER_IDS`-gated HTTP endpoint (`POST /api/v1/admin/merge-queue/replay`).

## Remaining Optional Live-Verification Follow-Ups

- Run `05b-UAT` live browser walkthrough against a running local Docker Compose stack with `OPENAI_API_KEY` set.
- Run `uv run python -m eval.summarization --live` against live OpenAI prior to public launch.
