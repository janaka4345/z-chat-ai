from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

from fastapi import Header

from app.errors.exceptions import validation_error
from app.settings import DEFAULT_DEV_USER_ID, get_settings


@dataclass(frozen=True, slots=True)
class CurrentUser:
    id: UUID


async def get_current_user(
    x_user_id: Annotated[str | None, Header(alias="X-User-Id")] = None,
) -> CurrentUser:
    settings = get_settings()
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

    return CurrentUser(id=user_id)
