from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.branches import BranchResponse


class ThreadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID | None
    title: str | None = None
    created_at: datetime


class CreateThreadResponse(BaseModel):
    thread: ThreadResponse
    root_branch: BranchResponse
