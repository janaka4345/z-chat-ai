from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict


class MessageRole(StrEnum):
    ASSISTANT = "assistant"
    SYSTEM = "system"
    USER = "user"


FORKABLE_ROLES = frozenset({MessageRole.ASSISTANT, MessageRole.SYSTEM})


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    branch_id: int
    role: str
    content: str | None
    kind: str
    metadata_json: dict[str, Any] | None
    created_at: datetime
