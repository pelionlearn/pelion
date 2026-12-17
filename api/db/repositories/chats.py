import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import Chat, ChatMessage
from exceptions import errors


async def get_messages(db: AsyncSession, chat_id: UUID, limit: int = 50):
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)  # TODO: add pagination (likely w/ timestamp cursor)
    )

    result = await db.execute(stmt)

    return list(reversed(result.scalars().all()))


async def get_all_messages(db: AsyncSession, chat_id: UUID):
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.created_at.asc())
    )

    result = await db.execute(stmt)

    return result.scalars().all()


async def create_chat(
    db: AsyncSession, classroom_id: UUID, creator_id: UUID, name: str, public: bool
):
    obj = Chat(
        name=name, classroom_id=classroom_id, creator_id=creator_id, public=public
    )
    db.add(obj)
    await db.flush()
    await db.refresh(obj)

    return obj


async def get_public_chats(db: AsyncSession, classroom_id):
    stmt = select(Chat).where(Chat.classroom_id == classroom_id, Chat.public == True)
    return (await db.scalars(stmt)).all()


async def get_private_chats(db: AsyncSession, classroom_id, user_id):
    stmt = select(Chat).where(
        Chat.classroom_id == classroom_id,
        Chat.creator_id == user_id,
        Chat.public == False,
    )
    return (await db.scalars(stmt)).all()


async def get_chats(db: AsyncSession, classroom_id: UUID, user_id: UUID):
    public_chats = await get_public_chats(db, classroom_id)
    private_chats = await get_private_chats(db, classroom_id, user_id)
    return public_chats + private_chats


async def get_chat(db: AsyncSession, chat_id):
    chat = await db.get(Chat, chat_id)

    return chat


async def delete_chat(db: AsyncSession, chat_id):
    obj = await db.get(Chat, chat_id)
    if obj is None:
        return  # idempotency typeshi
    await db.delete(obj)
    await db.flush()


async def create_message(
    db: AsyncSession, chat_id: UUID, sender_id: UUID | None, role: str, content: str
):
    message = ChatMessage(
        chat_id=chat_id,
        sender_id=sender_id,
        role=role,
        content=content,
    )
    db.add(message)
    await db.flush()
    await db.refresh(message)

    return message
