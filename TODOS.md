# Deferred work

Captured from engineering review (2026-05-09). Items were explicitly accepted as follow-ups rather than blocking the CEO execution plan.

## 1. Merge-queue incident runbook

- **What:** Document how operators diagnose and recover when the pending-merge queue stalls, retries exhaust, or DLQ fills.
- **Why:** Merge persistence failures are in the failure-mode matrix; without a runbook, on-call ends up improvising and users see silent delay.
- **Pros:** Faster recovery, clearer escalation, fewer bad manual DB edits.
- **Cons:** Needs maintenance as queue semantics evolve.
- **Context:** CEO plan includes durable pending-merge queue plus retry worker. Runbook should cover backoff caps, idempotency keys, safe replay, and when to freeze writes.
- **Depends on / blocked by:** Merge pipeline and observability hooks exist enough to describe real signals (queue depth, DLQ rate, merge latency).

## 2. Synthetic branch-density load harness

- **What:** Automated harness that creates graphs at 30 / 100 / 300 branches and measures layout, fetch, and interaction latency.
- **Why:** Canvas clutter and virtualization behavior are core risks; guessing performance from UI mocks fails in production-like graphs.
- **Pros:** Catches collapse-policy and pagination mistakes early; gives repeatable regression signal.
- **Cons:** Harness maintenance cost; needs realistic payload shapes.
- **Context:** Align metrics with CEO decisions on viewport virtualization and progressive disclosure.
- **Depends on / blocked by:** Stable branch graph API and seed data strategy.

## 3. Admin merge-event replay tool (safe mode)

- **What:** Operator-facing tool to replay merge events from audit-friendly storage with dry-run and scoped replay modes.
- **Why:** When merge integrity bugs appear, replay is safer than ad hoc SQL or manual patch-ups.
- **Pros:** Faster incident closure, less chance of double-applying merges.
- **Cons:** Must enforce strict auth and auditing; misuse risk if shipped too broadly.
- **Context:** Pairs with normalized `merge_events` persistence from the CEO architecture notes.
- **Depends on / blocked by:** Merge event schema deployed and immutable audit trail defined.
