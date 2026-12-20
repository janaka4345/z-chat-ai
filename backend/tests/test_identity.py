import asyncio
import base64
import hashlib
import hmac
import subprocess
import sys

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.settings import DEFAULT_DEV_USER_ID, get_settings

ENV_USER_ID = "00000000-0000-4000-8000-000000000002"
HEADER_USER_ID = "00000000-0000-4000-8000-000000000003"
BEARER_USER_ID = "00000000-0000-4000-8000-000000000004"
TEST_APP_SECRET = "0123456789abcdef0123456789abcdef"


def _independent_mint_token(user_id: str, secret: str) -> str:
    payload = base64.urlsafe_b64encode(user_id.encode("utf-8")).rstrip(b"=").decode("ascii")
    sig = hmac.new(secret.encode("utf-8"), payload.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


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


@pytest.mark.asyncio
async def test_bearer_token_accepted_in_dev_and_overrides_x_user_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENV", "dev")
    token = _independent_mint_token(BEARER_USER_ID, TEST_APP_SECRET)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={
                "Authorization": f"Bearer {token}",
                "X-User-Id": HEADER_USER_ID,
            },
        )
    assert response.status_code == 200
    assert response.json() == {"user_id": BEARER_USER_ID}


@pytest.mark.asyncio
async def test_non_dev_rejects_missing_bearer_even_with_x_user_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENV", "production")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={"X-User-Id": HEADER_USER_ID},
        )
    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_non_dev_accepts_valid_bearer_token_and_ignores_x_user_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENV", "staging")
    token = _independent_mint_token(BEARER_USER_ID, TEST_APP_SECRET)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={
                "Authorization": f"Bearer {token}",
                "X-User-Id": "not-even-a-uuid",
            },
        )
    assert response.status_code == 200
    assert response.json() == {"user_id": BEARER_USER_ID}


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "auth_header",
    [
        "Basic dXNlcjpwYXNz",
        "Bearer ",
        "Bearer malformed-without-dot",
        f"Bearer {_independent_mint_token(BEARER_USER_ID, 'wrong-secret-0123456789abcdef')}",
        f"Bearer {_independent_mint_token('not-a-uuid', TEST_APP_SECRET)}",
    ],
)
async def test_invalid_bearer_rejected_with_401_in_any_env(
    monkeypatch: pytest.MonkeyPatch,
    auth_header: str,
) -> None:
    for env_name in ("dev", "production"):
        monkeypatch.setenv("ENV", env_name)
        get_settings.cache_clear()
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get(
                "/api/v1/me",
                headers={
                    "Authorization": auth_header,
                    "X-User-Id": HEADER_USER_ID,
                },
            )
        assert response.status_code == 401, f"env={env_name} header={auth_header}"
        assert response.json()["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_cli_mint_token_produces_accepted_bearer_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENV", "production")
    result = await asyncio.to_thread(
        subprocess.run,
        [sys.executable, "-m", "app.cli.mint_token", BEARER_USER_ID],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    minted = result.stdout.strip()
    assert minted == _independent_mint_token(BEARER_USER_ID, TEST_APP_SECRET)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {minted}"},
        )
    assert response.status_code == 200
    assert response.json() == {"user_id": BEARER_USER_ID}


def test_cli_mint_token_rejects_invalid_uuid() -> None:
    result = subprocess.run(
        [sys.executable, "-m", "app.cli.mint_token", "not-a-uuid"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert result.stderr.strip() != ""
