from __future__ import annotations

from enum import StrEnum


class MessageRole(StrEnum):
    ASSISTANT = "assistant"
    SYSTEM = "system"
    USER = "user"


FORKABLE_ROLES = frozenset({MessageRole.ASSISTANT, MessageRole.SYSTEM})
