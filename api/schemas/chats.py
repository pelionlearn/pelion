from datetime import datetime
from pydantic import BaseModel
from uuid import UUID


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
    content: str


class ChatMessageRead(BaseModel):
    id: UUID
    chat_id: UUID
    sender_id: UUID
    role: str
    content: str
    created_at: datetime
