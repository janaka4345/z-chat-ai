# Merge-Queue Incident Runbook

Operator guide for diagnosing and recovering from stalled merge queues, rising DLQ counts, or merge-block integrity incidents in `z-chat-ai`.

## 1. Detection Signals

Monitor these primary indicators before mutating any state:

- **Prometheus metrics** (`GET /metrics/`):
  - `zchat_merges_queued_total` growing while `zchat_merges_succeeded_total` stays flat → worker stalled, crashed, or cron tick failing.
  - `zchat_merges_dlq_total` increasing → merge events exhausted `MERGE_MAX_ATTEMPTS`.
- **Admin queue inspection** (requires an `ADMIN_USER_IDS`-listed HMAC bearer token in non-dev):
  ```bash
  curl -sf -H "Authorization: Bearer $ADMIN_TOKEN" \
    https://your-host/api/v1/admin/merge-queue/pending?limit=100

  curl -sf -H "Authorization: Bearer $ADMIN_TOKEN" \
    https://your-host/api/v1/admin/merge-queue/dlq?limit=100
  ```
- **Worker / Cron health**:
  - Docker Compose: `docker compose -f docker-compose.prod.yml ps worker` and `logs -f worker`.
  - Vercel Serverless: check Vercel Cron execution logs for `POST /api/v1/internal/merge-queue/tick` (`401`/`403` indicates `CRON_SECRET` / `APP_SECRET` mismatch).

## 2. Retry Backoff & Caps

- Each failed attempt increments `attempt_count` and sets `last_error`.
- Exponential backoff delay: `MERGE_RETRY_BASE_SECONDS * 2^(attempt_count - 1)` (default base: `30s` → `30s, 60s, 120s, 240s`).
- Once `attempt_count >= MERGE_MAX_ATTEMPTS` (default `5`), the event transitions to `status = 'dlq'` with `dlq_at` set and `next_retry_at = NULL`.
- Per-parent canonical FIFO ordering: the worker claims the oldest pending merge per `target_branch_id` using `SELECT ... FOR UPDATE SKIP LOCKED`, preventing concurrent worker replicas or overlapping cron ticks from double-claiming rows.

## 3. Idempotency Guarantees

- **Enqueue-time:** `merge_events` enforces a composite unique constraint on `(target_branch_id, idempotency_key)`. Re-submitting the same key on the same target branch returns the existing event (`200`), and two tenants submitting the same key on different branches never collide.
- **Apply-time:** Before inserting a `merge_block` message, `GraphRepository.merge_block_exists_for_event` checks Postgres via a SQL JSONB containment predicate (`metadata_json @> '{"merge_event_id": <id>}'`). Replaying an event whose merge block already exists is skipped cleanly — **never run ad hoc `DELETE` or `INSERT` SQL on `messages`**.

## 4. Safe-Mode Replay Procedure

Always run **dry-run first**, inspect the candidate/replayed/skipped counts and structured audit logs (`app.audit.merge_replay`), and only then apply.

### Option A: Operator CLI (Docker Compose / SSH)

```bash
# 1. Dry-run (default — mutates nothing)
uv run python -m app.cli.replay_merges --status dlq --operator oncall-name

# 2. Apply after verifying scope and counts
uv run python -m app.cli.replay_merges --status dlq --operator oncall-name --apply

# Single event or thread scope:
uv run python -m app.cli.replay_merges --event-id 42 --apply
uv run python -m app.cli.replay_merges --thread-id <thread-uuid> --status dlq --apply
```

### Option B: Admin HTTP Endpoint (Vercel or Remote)

```bash
# 1. Dry-run (dry_run defaults to true)
curl -sf -X POST https://your-host/api/v1/admin/merge-queue/replay \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "dlq", "dry_run": true}'

# 2. Apply
curl -sf -X POST https://your-host/api/v1/admin/merge-queue/replay \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "dlq", "dry_run": false}'
```

Reset events return to `status = 'pending'`, `attempt_count = 0`, `next_retry_at = now()`, `dlq_at = NULL`, and are picked up on the next worker poll or cron tick.

## 5. When to Freeze Writes

Freeze alpha API writes immediately if:
- `last_error` shows repeated database schema/constraint errors, serialization failures, or suspected data corruption.
- DLQ grows continuously after a bad deploy even after fixing worker connectivity.
- Replayed events immediately return to DLQ with the same unhandled error.

To freeze writes:
1. Set `FF_PRIVATE_ALPHA=0` in `.env.prod` (or Vercel project env) and restart/redeploy `backend`. All alpha thread/branch/merge endpoints return `404` immediately while `/healthz`, `/metrics/`, and internal diagnostics remain reachable.
2. Diagnose root cause, deploy the fix, run a dry-run replay, then apply replay and verify `zchat_merges_succeeded_total` advances.
3. Restore `FF_PRIVATE_ALPHA=1` once the queue drains cleanly.
