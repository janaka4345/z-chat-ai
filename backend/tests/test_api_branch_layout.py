"""Batch branch layout persistence: PATCH /api/v1/threads/{thread_id}/branches/layout."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import (
    NON_OWNER_USER_ID,
    OWNER_USER_ID,
    seed_branch_chain,
    seed_thread_with_message,
)


def _owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(OWNER_USER_ID)}


def _non_owner_headers() -> dict[str, str]:
    return {"X-User-Id": str(NON_OWNER_USER_ID)}


@pytest.mark.asyncio
async def test_patch_branch_layout_persists_positions_and_dimensions(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    root, child = branches[0], branches[1]

    patch_response = await api_client.patch(
        f"/api/v1/threads/{thread.id}/branches/layout",
        headers=_owner_headers(),
        json={
            "updates": [
                {
                    "branch_id": root.id,
                    "pos_x": 120.5,
                    "pos_y": -40.25,
                    "width": 420.0,
                    "height": 560.0,
                },
                {
                    "branch_id": child.id,
                    "pos_x": 640.0,
                    "pos_y": 80.0,
                },
            ]
        },
    )
    assert patch_response.status_code == 200
    updated_by_id = {item["id"]: item for item in patch_response.json()}
    assert updated_by_id[root.id]["pos_x"] == pytest.approx(120.5)
    assert updated_by_id[root.id]["pos_y"] == pytest.approx(-40.25)
    assert updated_by_id[root.id]["width"] == pytest.approx(420.0)
    assert updated_by_id[root.id]["height"] == pytest.approx(560.0)
    assert updated_by_id[child.id]["pos_x"] == pytest.approx(640.0)
    assert updated_by_id[child.id]["pos_y"] == pytest.approx(80.0)
    assert updated_by_id[child.id]["width"] is None
    assert updated_by_id[child.id]["height"] is None

    # Subsequent position-only PATCH preserves previously saved dimensions
    move_only = await api_client.patch(
        f"/api/v1/threads/{thread.id}/branches/layout",
        headers=_owner_headers(),
        json={
            "updates": [
                {
                    "branch_id": root.id,
                    "pos_x": 200.0,
                    "pos_y": 10.0,
                },
            ]
        },
    )
    assert move_only.status_code == 200

    get_response = await api_client.get(
        f"/api/v1/threads/{thread.id}/branches",
        headers=_owner_headers(),
    )
    assert get_response.status_code == 200
    fetched_by_id = {item["id"]: item for item in get_response.json()}
    assert fetched_by_id[root.id]["pos_x"] == pytest.approx(200.0)
    assert fetched_by_id[root.id]["pos_y"] == pytest.approx(10.0)
    assert fetched_by_id[root.id]["width"] == pytest.approx(420.0)
    assert fetched_by_id[root.id]["height"] == pytest.approx(560.0)
    assert fetched_by_id[child.id]["pos_x"] == pytest.approx(640.0)
    assert fetched_by_id[child.id]["pos_y"] == pytest.approx(80.0)


@pytest.mark.asyncio
async def test_patch_branch_layout_enforces_thread_ownership(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    thread, branch, _message = await seed_thread_with_message(db_session)

    with patch("app.auth.authorization.audit_log.warning") as warn_mock:
        response = await api_client.patch(
            f"/api/v1/threads/{thread.id}/branches/layout",
            headers=_non_owner_headers(),
            json={
                "updates": [
                    {"branch_id": branch.id, "pos_x": 10.0, "pos_y": 20.0},
                ]
            },
        )

    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"
    warn_mock.assert_called_once()
    payload = json.loads(warn_mock.call_args.args[0])
    assert payload["outcome"] == "forbidden"
    assert payload["resource_type"] == "thread"

    # Verify nothing was persisted
    get_response = await api_client.get(
        f"/api/v1/threads/{thread.id}/branches",
        headers=_owner_headers(),
    )
    assert get_response.status_code == 200
    assert get_response.json()[0]["pos_x"] is None


@pytest.mark.asyncio
async def test_patch_branch_layout_rejects_cross_thread_branch_ids_atomically(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    thread_a, branch_a, _ = await seed_thread_with_message(db_session)
    _thread_b, branch_b, _ = await seed_thread_with_message(db_session)

    response = await api_client.patch(
        f"/api/v1/threads/{thread_a.id}/branches/layout",
        headers=_owner_headers(),
        json={
            "updates": [
                {"branch_id": branch_a.id, "pos_x": 100.0, "pos_y": 200.0},
                {"branch_id": branch_b.id, "pos_x": 300.0, "pos_y": 400.0},
            ]
        },
    )
    assert response.status_code == 422

    # Atomic rollback: branch_a must not have been updated
    get_response = await api_client.get(
        f"/api/v1/threads/{thread_a.id}/branches",
        headers=_owner_headers(),
    )
    assert get_response.status_code == 200
    assert get_response.json()[0]["pos_x"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "raw_body",
    [
        '{"updates": []}',
        '{"updates": [{"branch_id": 1, "pos_x": NaN, "pos_y": 0}]}',
        '{"updates": [{"branch_id": 1, "pos_x": Infinity, "pos_y": 0}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": -Infinity}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "width": 0}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "width": -120}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "height": 0}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "height": -50}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "width": Infinity}]}',
        '{"updates": [{"branch_id": 1, "pos_x": 0, "pos_y": 0, "height": NaN}]}',
    ],
)
async def test_patch_branch_layout_rejects_invalid_coordinates_and_dimensions(
    api_client: AsyncClient,
    db_session: AsyncSession,
    raw_body: str,
) -> None:
    thread, branch, _ = await seed_thread_with_message(db_session)
    body = raw_body.replace('"branch_id": 1', f'"branch_id": {branch.id}')

    response = await api_client.patch(
        f"/api/v1/threads/{thread.id}/branches/layout",
        headers={**_owner_headers(), "Content-Type": "application/json"},
        content=body,
    )
    assert response.status_code == 422
