from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime

import pytest
from httpx import AsyncClient

from app.api import branches as branches_api
from app.api.deps import get_db_session
from app.main import app
from app.rate_limit import limiter
from app.schemas.branches import BranchResponse, ForkResponse, MergeResponse
from app.settings import get_settings


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def _stub_branch_deps(monkeypatch: pytest.MonkeyPatch):
    class _DummySession:
        async def commit(self) -> None:
            return None

        async def rollback(self) -> None:
            return None

    async def _override_db_session():
        yield _DummySession()

    @asynccontextmanager
    async def _dummy_session_factory():
        yield _DummySession()

    async def _noop_authorize(*_args, **_kwargs) -> None:
        return None

    async def _fake_fork(self, *_args, **_kwargs) -> ForkResponse:
        now = datetime.now(UTC)
        return ForkResponse(
            branch=BranchResponse(
                id=2,
                thread_id=uuid.uuid4(),
                parent_branch_id=1,
                path="root.a",
                created_at=now,
                is_streaming=False,
                stream_started_at=None,
            ),
            existing=False,
        )

    async def _fake_merge(self, *_args, **_kwargs) -> MergeResponse:
        return MergeResponse(
            merge_event_id=1,
            existing=False,
            status="pending",
        )

    async def _fake_start_stream(self, *_args, **_kwargs) -> None:
        return None

    async def _fake_end_stream(self, *_args, **_kwargs) -> None:
        return None

    async def _fake_stream_frames(self, *_args, **_kwargs):
        yield 'data: {"type":"done"}\n\n'

    app.dependency_overrides[get_db_session] = _override_db_session
    monkeypatch.setattr(branches_api, "authorize_branch_owner", _noop_authorize)
    monkeypatch.setattr(branches_api.ForkService, "fork", _fake_fork)
    monkeypatch.setattr(branches_api.MergeService, "request_merge", _fake_merge)
    monkeypatch.setattr(branches_api.StreamService, "start_stream", _fake_start_stream)
    monkeypatch.setattr(branches_api.StreamService, "end_stream", _fake_end_stream)
    monkeypatch.setattr(
        branches_api.MessagePipelineService,
        "stream_sse_frames",
        _fake_stream_frames,
    )
    previous_factory = getattr(app.state, "session_factory", None)
    app.state.session_factory = _dummy_session_factory
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_db_session, None)
        app.state.session_factory = previous_factory


async def test_cors_allows_corrected_prod_origin_and_rejects_typo(
    api_client: AsyncClient,
) -> None:
    allowed = await api_client.options(
        "/healthz",
        headers={
            "Origin": "https://z-chat-ai.orynlabs.site",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type, X-User-Id, X-Request-Id",
        },
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "https://z-chat-ai.orynlabs.site"
    allow_methods = {
        m.strip() for m in allowed.headers.get("access-control-allow-methods", "").split(",")
    }
    assert allow_methods == {"GET", "POST", "PATCH", "OPTIONS"}
    assert "*" not in allow_methods

    typo = await api_client.options(
        "/healthz",
        headers={
            "Origin": "https://z-chzat-ai.orynlabs.site",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert typo.headers.get("access-control-allow-origin") is None


async def test_cors_rejects_disallowed_method_and_header_on_preflight(
    api_client: AsyncClient,
) -> None:
    bad_method = await api_client.options(
        "/healthz",
        headers={
            "Origin": "https://z-chat-ai.orynlabs.site",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert bad_method.status_code == 400

    bad_header = await api_client.options(
        "/healthz",
        headers={
            "Origin": "https://z-chat-ai.orynlabs.site",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "X-Disallowed-Header",
        },
    )
    assert bad_header.status_code == 400


@pytest.mark.usefixtures("_stub_branch_deps")
async def test_rate_limit_enforced_on_fork_endpoint(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "1")
    monkeypatch.setenv("RATE_LIMIT_FORK", "2/minute")
    get_settings.cache_clear()

    payload = {"source_message_id": str(uuid.uuid4()), "client_request_id": "req-1"}
    r1 = await api_client.post("/api/v1/branches/1/fork", json=payload)
    r2 = await api_client.post("/api/v1/branches/1/fork", json=payload)
    r3 = await api_client.post("/api/v1/branches/1/fork", json=payload)

    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r3.status_code == 429
    body = r3.json()
    assert body["code"] == "RATE_LIMIT_EXCEEDED"
    assert body["message"] == "Rate limit exceeded"
    assert "limit" in body["details"]


@pytest.mark.usefixtures("_stub_branch_deps")
async def test_rate_limit_enforced_on_merge_endpoint(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "1")
    monkeypatch.setenv("RATE_LIMIT_MERGE", "1/minute")
    get_settings.cache_clear()

    payload = {"idempotency_key": "k-1"}
    r1 = await api_client.post("/api/v1/branches/2/merge", json=payload)
    r2 = await api_client.post("/api/v1/branches/2/merge", json=payload)

    assert r1.status_code == 201
    assert r2.status_code == 429
    assert r2.json()["code"] == "RATE_LIMIT_EXCEEDED"


@pytest.mark.usefixtures("_stub_branch_deps")
async def test_rate_limit_enforced_on_messages_stream_endpoint(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "1")
    monkeypatch.setenv("RATE_LIMIT_MESSAGES", "1/minute")
    get_settings.cache_clear()

    payload = {"content": "hello"}
    r1 = await api_client.post("/api/v1/branches/1/messages", json=payload)
    r2 = await api_client.post("/api/v1/branches/1/messages", json=payload)

    assert r1.status_code == 200
    assert r2.status_code == 429
    assert r2.json()["code"] == "RATE_LIMIT_EXCEEDED"


@pytest.mark.usefixtures("_stub_branch_deps")
async def test_rate_limit_toggle_disables_enforcement(
    api_client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "0")
    monkeypatch.setenv("RATE_LIMIT_FORK", "1/minute")
    get_settings.cache_clear()

    payload = {"source_message_id": str(uuid.uuid4()), "client_request_id": "req-1"}
    r1 = await api_client.post("/api/v1/branches/1/fork", json=payload)
    r2 = await api_client.post("/api/v1/branches/1/fork", json=payload)

    assert r1.status_code == 201
    assert r2.status_code == 201
