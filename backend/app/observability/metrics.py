from __future__ import annotations

from prometheus_client import Counter

zchat_branches_created_total = Counter(
    "zchat_branches_created_total",
    "Threads created with a root branch",
)
zchat_forks_attempted_total = Counter(
    "zchat_forks_attempted_total",
    "Fork operations attempted",
)
zchat_forks_rejected_stream_lock_total = Counter(
    "zchat_forks_rejected_stream_lock_total",
    "Fork attempts rejected due to active stream lock",
)
zchat_merges_queued_total = Counter(
    "zchat_merges_queued_total",
    "New merge events enqueued (non-idempotent)",
)
zchat_merges_succeeded_total = Counter(
    "zchat_merges_succeeded_total",
    "Merge worker applied merge blocks successfully",
)
zchat_merges_dlq_total = Counter(
    "zchat_merges_dlq_total",
    "Merge events moved to dead-letter queue",
)
zchat_summarizer_fallbacks_total = Counter(
    "zchat_summarizer_fallbacks_total",
    "Context assembly used summarizer fallback path",
)
zchat_unhandled_exceptions_total = Counter(
    "zchat_unhandled_exceptions_total",
    "Unhandled exceptions caught by global handler",
)


def inc_branches_created() -> None:
    zchat_branches_created_total.inc()


def inc_fork_attempt() -> None:
    zchat_forks_attempted_total.inc()


def inc_fork_rejected_stream_lock() -> None:
    zchat_forks_rejected_stream_lock_total.inc()


def inc_merges_queued() -> None:
    zchat_merges_queued_total.inc()


def inc_merges_succeeded() -> None:
    zchat_merges_succeeded_total.inc()


def inc_merges_dlq() -> None:
    zchat_merges_dlq_total.inc()


def inc_summarizer_fallback() -> None:
    zchat_summarizer_fallbacks_total.inc()


def inc_unhandled_exceptions() -> None:
    zchat_unhandled_exceptions_total.inc()
