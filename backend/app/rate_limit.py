from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.settings import get_settings


def _rate_limit_exempt() -> bool:
    return not get_settings().rate_limit_enabled


limiter = Limiter(key_func=get_remote_address)


def messages_rate_limit() -> str:
    return get_settings().rate_limit_messages


def fork_rate_limit() -> str:
    return get_settings().rate_limit_fork


def merge_rate_limit() -> str:
    return get_settings().rate_limit_merge


def is_rate_limit_exempt() -> bool:
    return _rate_limit_exempt()
