from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ChatCreate(BaseModel):
    name: str
    public: bool


class ChatRead(BaseModel):
    id: UUID
    name: str
    public: bool
    classroom_id: UUID
    creator_id: UUID


class ChatMessageCreate(BaseModel):
    content: str = Field(min_length=1)


class ChatMessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    chat_id: UUID
    sender_id: UUID | None = None
    role: str
    content: str
    created_at: datetime
