from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class BranchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    thread_id: uuid.UUID
    parent_branch_id: int | None
    path: str
    created_at: datetime
    is_streaming: bool
    stream_started_at: datetime | None


class ForkRequest(BaseModel):
    source_message_id: uuid.UUID
    client_request_id: str = Field(min_length=1)


class ForkResponse(BaseModel):
    branch: BranchResponse
    existing: bool


class MessageStreamRequest(BaseModel):
    content: str = Field(min_length=1)


class SseTokenEvent(BaseModel):
    type: Literal["token"] = "token"
    delta: str


class SseDoneEvent(BaseModel):
    type: Literal["done"] = "done"
    message_id: uuid.UUID
    warning: dict[str, Any] | None = None
    error: dict[str, Any] | None = None
