import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.settings import DEFAULT_DEV_USER_ID, get_settings

ENV_USER_ID = "00000000-0000-4000-8000-000000000002"
HEADER_USER_ID = "00000000-0000-4000-8000-000000000003"


@pytest.fixture(autouse=True)
def _clear_settings_cache() -> None:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_identity_header_wins_over_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEV_USER_ID", ENV_USER_ID)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={"X-User-Id": HEADER_USER_ID},
        )
    assert response.status_code == 200
    assert response.json() == {"user_id": HEADER_USER_ID}


@pytest.mark.asyncio
async def test_identity_uses_dev_user_id_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEV_USER_ID", ENV_USER_ID)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/me")
    assert response.status_code == 200
    assert response.json() == {"user_id": ENV_USER_ID}


@pytest.mark.asyncio
async def test_identity_falls_back_to_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEV_USER_ID", raising=False)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/v1/me")
    assert response.status_code == 200
    assert response.json() == {"user_id": str(DEFAULT_DEV_USER_ID)}


@pytest.mark.asyncio
async def test_identity_malformed_header_returns_validation_error() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={"X-User-Id": "not-a-uuid"},
        )
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert body["message"] == "Invalid user id"
    assert body["details"]["field"] == "X-User-Id"
