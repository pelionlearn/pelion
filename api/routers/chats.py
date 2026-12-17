from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import current_active_user
from auth.authorization import (
    require_chat_member,
    require_chat_owner,
    require_classroom_member,
)
from db import repositories
from db.database import get_db
from db.models import User
from schemas.chats import ChatCreate, ChatMessageCreate, ChatMessageRead, ChatRead

router = APIRouter(tags=["Chats"])


@router.post("/classrooms/{classroom_id}/chats", response_model=ChatRead)
async def create_chat(
    chat: ChatCreate,
    classroom_id: UUID,
    user: User = Depends(current_active_user),
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.chats.create_chat(
        db, classroom_id, user.id, chat.name, chat.public
    )


@router.delete("/chats/{chat_id}")
async def delete_chat(
    chat_id: UUID,
    user: User = Depends(current_active_user),
    _member: None = Depends(require_classroom_member),
    _chat_owner: None = Depends(require_chat_owner),
    db: AsyncSession = Depends(get_db),
):
    await repositories.chats.delete_chat(db, chat_id)


@router.get("/classrooms/{classroom_id}/chats", response_model=list[ChatRead])
async def get_chats(
    classroom_id: UUID,
    user: User = Depends(current_active_user),
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.chats.get_chats(db, classroom_id, user.id)


@router.get("/chats/{chat_id}", response_model=ChatRead)
async def get_chat(
    chat_id: UUID,
    _chat_member: None = Depends(require_chat_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.chats.get_chat(db, chat_id)


@router.get("/chats/{chat_id}/messages", response_model=list[ChatMessageRead])
async def get_messages(
    chat_id: UUID,
    _chat_member: None = Depends(require_chat_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.chats.get_messages(db, chat_id)
