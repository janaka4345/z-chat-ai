from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Header, Request

from app.auth.tokens import verify_bearer_token
from app.errors.exceptions import forbidden, unauthorized, validation_error
from app.request_context import request_id_ctx
from app.settings import DEFAULT_DEV_USER_ID, get_settings


@dataclass(frozen=True, slots=True)
class CurrentUser:
    id: UUID


def _extract_bearer_token(authorization: str) -> str:
    scheme, _, token = authorization.strip().partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise unauthorized(message="Invalid authorization header")
    return token.strip()


async def get_current_user(
    request: Request,
    authorization: Annotated[str | None, Header(alias="Authorization")] = None,
    x_user_id: Annotated[str | None, Header(alias="X-User-Id")] = None,
) -> CurrentUser:
    settings = get_settings()

    if authorization is not None:
        raw_token = _extract_bearer_token(authorization)
        try:
            user_id = verify_bearer_token(raw_token, settings.app_secret)
        except ValueError as exc:
            raise unauthorized(message="Invalid bearer token") from exc
        request.state.user_id = str(user_id)
        return CurrentUser(id=user_id)

    if not settings.is_dev:
        raise unauthorized(message="Bearer token required")

    if x_user_id is not None:
        raw = x_user_id
    elif settings.dev_user_id is not None:
        raw = str(settings.dev_user_id)
    else:
        raw = str(DEFAULT_DEV_USER_ID)

    try:
        user_id = UUID(raw)
    except ValueError:
        raise validation_error(
            message="Invalid user id",
            details={"field": "X-User-Id", "value": x_user_id},
        )

    request.state.user_id = str(user_id)
    return CurrentUser(id=user_id)


async def require_admin(
    request: Request,
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> CurrentUser:
    from app.auth.authorization import emit_authz_denied

    settings = get_settings()
    if user.id not in settings.parsed_admin_user_ids:
        emit_authz_denied(
            request_id=request_id_ctx.get() or "",
            attempted_user_id=user.id,
            owner_id=None,
            resource_type="admin",
            resource_id=request.url.path,
            route=request.url.path,
        )
        raise forbidden(message="Admin access required")
    return user
