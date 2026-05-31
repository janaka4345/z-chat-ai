from __future__ import annotations

import json
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any
from unittest.mock import patch

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import NON_OWNER_USER_ID, OWNER_USER_ID, seed_thread_with_message


@dataclass(frozen=True)
class AuthzRouteCase:
    name: str
    method: str
    path: Callable[[dict[str, Any]], str]
    json_body: Callable[[dict[str, Any]], dict[str, Any] | None] | None = None


def _owner_headers(user_id: uuid.UUID = OWNER_USER_ID) -> dict[str, str]:
    return {"X-User-Id": str(user_id)}


def _non_owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(NON_OWNER_USER_ID)}


@pytest.fixture
async def owner_graph(db_session: AsyncSession) -> dict[str, Any]:
    thread, branch, message = await seed_thread_with_message(db_session)
    return {
        "thread_id": thread.id,
        "branch_id": branch.id,
        "message_id": message.id,
    }


def _route_cases() -> list[AuthzRouteCase]:
    return [
        AuthzRouteCase(
            name="post_threads",
            method="POST",
            path=lambda _ctx: "/api/v1/threads",
        ),
        AuthzRouteCase(
            name="get_thread_branches",
            method="GET",
            path=lambda ctx: f"/api/v1/threads/{ctx['thread_id']}/branches",
        ),
        AuthzRouteCase(
            name="post_fork",
            method="POST",
            path=lambda ctx: f"/api/v1/branches/{ctx['branch_id']}/fork",
            json_body=lambda ctx: {
                "source_message_id": str(ctx["message_id"]),
                "client_request_id": "authz-fork-1",
            },
        ),
        AuthzRouteCase(
            name="post_stream_start",
            method="POST",
            path=lambda ctx: f"/api/v1/branches/{ctx['branch_id']}/stream/start",
        ),
        AuthzRouteCase(
            name="post_stream_end",
            method="POST",
            path=lambda ctx: f"/api/v1/branches/{ctx['branch_id']}/stream/end",
        ),
    ]


@pytest.mark.asyncio
@pytest.mark.parametrize("route_case", _route_cases(), ids=lambda case: case.name)
async def test_non_owner_forbidden_on_graph_routes(
    api_client: AsyncClient,
    owner_graph: dict[str, Any],
    route_case: AuthzRouteCase,
) -> None:
    path = route_case.path(owner_graph)
    json_body = route_case.json_body(owner_graph) if route_case.json_body else None

    if route_case.name == "post_threads":
        owner_response = await api_client.post(
            path,
            headers=_owner_headers(),
        )
        assert owner_response.status_code == 201
        return

    response = await api_client.request(
        route_case.method,
        path,
        headers=_non_owner_headers(),
        json=json_body,
    )
    assert response.status_code == 403
    body = response.json()
    assert body["code"] == "FORBIDDEN"
    assert body["message"] == "Forbidden"


@pytest.mark.asyncio
async def test_forbidden_emits_audit(
    api_client: AsyncClient,
    owner_graph: dict[str, Any],
) -> None:
    thread_id = owner_graph["thread_id"]

    with patch("app.auth.authorization.audit_log.warning") as warn_mock:
        response = await api_client.get(
            f"/api/v1/threads/{thread_id}/branches",
            headers=_non_owner_headers(),
        )

    assert response.status_code == 403
    warn_mock.assert_called_once()
    payload = json.loads(warn_mock.call_args.args[0])
    assert payload["request_id"]
    assert payload["attempted_user_id"] == str(NON_OWNER_USER_ID)
    assert payload["owner_id"] == str(OWNER_USER_ID)
    assert payload["resource_type"] == "thread"
    assert payload["resource_id"] == str(thread_id)
    assert payload["outcome"] == "forbidden"
    assert payload["timestamp"]
