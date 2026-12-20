"""REL-01 toggle matrix for FF_PRIVATE_ALPHA (D-16–D-20).

GET /threads is gated when the flag is off so bootstrap UX can show the
private-alpha gate page instead of a broken canvas shell.
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient

from tests.conftest import OWNER_USER_ID


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


@pytest.fixture
def alpha_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FF_PRIVATE_ALPHA", "0")
    from app.settings import get_settings

    get_settings.cache_clear()


@pytest.fixture
def alpha_on(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FF_PRIVATE_ALPHA", "1")
    from app.settings import get_settings

    get_settings.cache_clear()


def assert_not_found_envelope(body: dict[str, object]) -> None:
    assert body["code"] == "NOT_FOUND"
    assert body["message"] == "Not found"
    assert "details" in body
    assert "disabled" not in body["message"].lower()
    assert "alpha" not in body["message"].lower()
    assert "feature" not in body["message"].lower()


@pytest.mark.asyncio
async def test_gated_routes_return_404_when_alpha_off(
    api_client: AsyncClient,
    alpha_off: None,
) -> None:
    cases = [
        ("GET", "/api/v1/me"),
        ("GET", "/api/v1/threads"),
        ("POST", "/api/v1/threads"),
        ("GET", "/api/v1/branches/1/messages"),
        ("POST", "/api/v1/branches/1/fork"),
        ("GET", "/api/v1/admin/merge-queue/dlq"),
        ("GET", "/api/v1/admin/merge-queue/pending"),
    ]
    for method, path in cases:
        response = await api_client.request(method, path, headers=_owner_headers())
        assert response.status_code == 404, f"{method} {path}"
        assert_not_found_envelope(response.json())


@pytest.mark.asyncio
async def test_ungated_routes_reachable_when_alpha_off(
    api_client: AsyncClient,
    alpha_off: None,
) -> None:
    health = await api_client.get("/healthz")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    metrics = await api_client.get("/metrics/")
    assert metrics.status_code == 200


@pytest.mark.asyncio
async def test_me_allowed_when_alpha_on(
    api_client: AsyncClient,
    alpha_on: None,
) -> None:
    me = await api_client.get("/api/v1/me", headers=_owner_headers())
    assert me.status_code == 200
    assert me.json() == {"user_id": str(OWNER_USER_ID)}


@pytest.mark.asyncio
async def test_threads_allowed_when_alpha_on(
    api_client: AsyncClient,
    alpha_on: None,
) -> None:
    create = await api_client.post("/api/v1/threads", headers=_owner_headers())
    assert create.status_code == 201

    listing = await api_client.get("/api/v1/threads", headers=_owner_headers())
    assert listing.status_code == 200
    assert isinstance(listing.json(), list)
