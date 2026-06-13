from __future__ import annotations

from app.errors.exceptions import AppError
from app.settings import get_settings


async def require_private_alpha() -> None:
    """Gate private-alpha routes when FF_PRIVATE_ALPHA is off (D-17).

    Returns generic 404 — never 403 — to avoid feature enumeration.
    """
    if not get_settings().ff_private_alpha:
        raise AppError(
            status_code=404,
            code="NOT_FOUND",
            message="Not found",
            details=None,
        )
