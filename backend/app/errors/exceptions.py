from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(eq=False)
class AppError(Exception):
    status_code: int
    code: str
    message: str
    details: dict[str, Any] | None = None


def unauthorized(
    message: str = "Unauthorized",
    details: dict[str, Any] | None = None,
) -> AppError:
    return AppError(
        status_code=401,
        code="UNAUTHORIZED",
        message=message,
        details=details,
    )


def forbidden(
    message: str = "Forbidden",
    details: dict[str, Any] | None = None,
) -> AppError:
    return AppError(
        status_code=403,
        code="FORBIDDEN",
        message=message,
        details=details,
    )


def not_found(
    message: str = "Not found",
    details: dict[str, Any] | None = None,
) -> AppError:
    return AppError(
        status_code=404,
        code="NOT_FOUND",
        message=message,
        details=details,
    )


def validation_error(
    message: str = "Validation error",
    details: dict[str, Any] | None = None,
) -> AppError:
    return AppError(
        status_code=422,
        code="VALIDATION_ERROR",
        message=message,
        details=details,
    )


def stream_lock_active(branch: Any = None) -> AppError:
    details: dict[str, Any] = {
        "hint": "Wait for the active stream to finish",
    }
    if branch is not None:
        branch_id = getattr(branch, "id", branch)
        details["branch_id"] = branch_id
        stream_started_at = getattr(branch, "stream_started_at", None)
        if stream_started_at is not None:
            details["stream_started_at"] = stream_started_at.isoformat()
    return AppError(
        status_code=409,
        code="STREAM_LOCK_ACTIVE",
        message="Cannot modify branch while stream is active",
        details=details,
    )


def fork_target_not_forkable() -> AppError:
    return AppError(
        status_code=422,
        code="FORK_TARGET_NOT_FORKABLE",
        message="Only assistant and system messages can be forked",
        details=None,
    )


def merge_no_parent_branch() -> AppError:
    return AppError(
        status_code=422,
        code="MERGE_NO_PARENT",
        message="Cannot merge a root branch without a parent",
        details=None,
    )
