from __future__ import annotations


def init_sentry(dsn: str | None) -> None:
    """Initialize Sentry when DSN is configured; no-op otherwise (D-05)."""
    if not dsn:
        return

    import sentry_sdk
    from sentry_sdk.integrations.fastapi import FastApiIntegration

    sentry_sdk.init(
        dsn=dsn,
        integrations=[FastApiIntegration()],
        traces_sample_rate=0.0,
        send_default_pii=False,
    )
