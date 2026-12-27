"""HTTP integration tests for fail-closed ADMIN_USER_IDS RBAC on admin routes."""

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.tokens import mint_bearer_token
from app.settings import get_settings
from tests.conftest import TEST_APP_SECRET

ADMIN_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000099")
NON_ADMIN_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000088")
ADMIN_ROUTES = (
    "/api/v1/admin/merge-queue/dlq",
    "/api/v1/admin/merge-queue/pending",
)


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_reject_non_admin_with_403(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    monkeypatch.setenv("ENV", "dev")
    monkeypatch.setenv("ADMIN_USER_IDS", str(ADMIN_USER_ID))
    get_settings.cache_clear()

    response = await api_client.get(
        path,
        headers={"X-User-Id": str(NON_ADMIN_USER_ID)},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_reject_non_admin_bearer_in_non_dev_with_403(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("ADMIN_USER_IDS", str(ADMIN_USER_ID))
    get_settings.cache_clear()

    token = mint_bearer_token(NON_ADMIN_USER_ID, TEST_APP_SECRET)
    response = await api_client.get(
        path,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_fail_closed_when_allowlist_empty_in_non_dev(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("ADMIN_USER_IDS", "")
    get_settings.cache_clear()

    token = mint_bearer_token(ADMIN_USER_ID, TEST_APP_SECRET)
    response = await api_client.get(
        path,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_fail_closed_when_allowlist_empty_in_dev(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    monkeypatch.setenv("ENV", "dev")
    monkeypatch.setenv("ADMIN_USER_IDS", "")
    get_settings.cache_clear()

    response = await api_client.get(
        path,
        headers={"X-User-Id": str(ADMIN_USER_ID)},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_reject_unauthenticated_in_non_dev_with_401(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("ADMIN_USER_IDS", str(ADMIN_USER_ID))
    get_settings.cache_clear()

    response = await api_client.get(
        path,
        headers={"X-User-Id": str(ADMIN_USER_ID)},
    )
    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
@pytest.mark.parametrize("path", ADMIN_ROUTES)
async def test_admin_routes_allow_listed_admin_with_bearer_token(
    api_client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
) -> None:
    del db_session
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("ADMIN_USER_IDS", f"{ADMIN_USER_ID}, {uuid.uuid4()}")
    get_settings.cache_clear()

    token = mint_bearer_token(ADMIN_USER_ID, TEST_APP_SECRET)
    response = await api_client.get(
        path,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)
