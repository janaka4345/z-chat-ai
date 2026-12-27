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
    title: str | None = None
    created_at: datetime
    is_streaming: bool
    stream_started_at: datetime | None
    fork_source_message_id: uuid.UUID | None = None
    pos_x: float | None = None
    pos_y: float | None = None
    width: float | None = None
    height: float | None = None


class BranchLayoutUpdateItem(BaseModel):
    branch_id: int
    pos_x: float = Field(allow_inf_nan=False)
    pos_y: float = Field(allow_inf_nan=False)
    width: float | None = Field(default=None, gt=0, le=10_000, allow_inf_nan=False)
    height: float | None = Field(default=None, gt=0, le=10_000, allow_inf_nan=False)


class BranchLayoutBatchRequest(BaseModel):
    updates: list[BranchLayoutUpdateItem] = Field(min_length=1, max_length=500)


class ForkRequest(BaseModel):
    source_message_id: uuid.UUID
    client_request_id: str = Field(min_length=1)


class ForkResponse(BaseModel):
    branch: BranchResponse
    existing: bool


class MergeRequest(BaseModel):
    idempotency_key: str = Field(min_length=1)
    summary: str | None = Field(
        default=None,
        description="Optional operator summary; worker uses structured branch digest when omitted",
    )


class MergeResponse(BaseModel):
    merge_event_id: int
    existing: bool
    status: str


class MergeBlockMetadata(BaseModel):
    source_branch_id: int
    source_branch_path: str
    merged_at: datetime
    merge_event_id: int


class MergeEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    target_branch_id: int
    source_branch_id: int | None
    status: str
    attempt_count: int
    last_error: str | None
    next_retry_at: datetime | None
    dlq_at: datetime | None
    created_at: datetime


# Admin routes reuse the same payload shape.
MergeEventAdminItem = MergeEventResponse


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
    branch_title: str | None = None
    thread_title: str | None = None
