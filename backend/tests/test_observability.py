"""OBS-01/02/03 integration tests for structured access logs and Prometheus counters."""

from __future__ import annotations

import json
import logging
from typing import Any

import pytest
from httpx import AsyncClient

from app.main import app
from tests.conftest import OWNER_USER_ID


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


def parse_prometheus_counter(metrics_text: str, name: str) -> float:
    """Return the latest sample value for a counter name (0.0 if absent)."""
    for line in metrics_text.splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) >= 2 and parts[0] == name:
            return float(parts[1])
    return 0.0


@pytest.mark.asyncio
async def test_access_log_emits_json_on_healthz(
    api_client: AsyncClient,
) -> None:
    from app.observability.logging import access_log

    captured: list[logging.LogRecord] = []

    class _ListHandler(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            captured.append(record)

    handler = _ListHandler()
    access_log.addHandler(handler)

    try:
        response = await api_client.get("/healthz")

        assert response.status_code == 200
        assert captured, "expected one access log line for /healthz"

        payload = json.loads(captured[-1].getMessage())
        assert payload["request_id"]
        assert payload["route"] == "/healthz"
        assert payload["method"] == "GET"
        assert payload["status_code"] == 200
        assert isinstance(payload["latency_ms"], (int, float))
        assert payload["latency_ms"] >= 0
        assert payload["outcome"] == "success"
        assert payload["timestamp"]
    finally:
        access_log.removeHandler(handler)


@pytest.mark.asyncio
async def test_metrics_branches_created_delta(
    api_client: AsyncClient,
    db_session: Any,
) -> None:
    del db_session  # ensures Postgres is available via fixture side effects

    before = await api_client.get("/metrics/")
    assert before.status_code == 200
    before_value = parse_prometheus_counter(
        before.text,
        "zchat_branches_created_total",
    )

    create_response = await api_client.post(
        "/api/v1/threads",
        headers=_owner_headers(),
    )
    assert create_response.status_code == 201

    after = await api_client.get("/metrics/")
    assert after.status_code == 200
    after_value = parse_prometheus_counter(
        after.text,
        "zchat_branches_created_total",
    )

    assert after_value - before_value >= 1


@pytest.mark.asyncio
async def test_unhandled_exception_logs_and_increments_counter(
    api_client: AsyncClient,
) -> None:
    from app.main import log as main_log

    captured: list[logging.LogRecord] = []

    class _ListHandler(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            captured.append(record)

    handler = _ListHandler()
    handler.setLevel(logging.ERROR)
    main_log.addHandler(handler)

    async def _crash() -> None:
        raise RuntimeError("observability unhandled test")

    route_path = "/test/observability-unhandled"
    app.add_api_route(route_path, _crash, methods=["GET"])

    try:
        before = await api_client.get("/metrics/")
        before_value = parse_prometheus_counter(
            before.text,
            "zchat_unhandled_exceptions_total",
        )

        response = await api_client.get(route_path)

        assert response.status_code == 500
        body = response.json()
        assert body["code"] == "INTERNAL_ERROR"
        assert body["details"] is None
        assert "observability unhandled test" not in body["message"]

        assert any(record.levelno >= logging.ERROR for record in captured)

        after = await api_client.get("/metrics/")
        after_value = parse_prometheus_counter(
            after.text,
            "zchat_unhandled_exceptions_total",
        )
        assert after_value - before_value >= 1
    finally:
        main_log.removeHandler(handler)
        app.router.routes = [
            route
            for route in app.router.routes
            if getattr(route, "path", None) != route_path
        ]
