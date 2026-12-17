from uuid import UUID

from fastapi import Depends, WebSocketException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import current_active_user, get_ws_user
from db import repositories
from db.database import get_db
from db.models import Chat, User
from exceptions import errors


async def require_classroom_member(
    classroom_id: UUID,
    current_user: User = Depends(current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if not await repositories.classroom_members.is_classroom_member(
        db, classroom_id, current_user.id
    ):
        raise errors.NotFoundError("Classroom not found")


async def require_classroom_owner(
    classroom_id: UUID,
    current_user: User = Depends(current_active_user),
    _member: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    if not await repositories.classrooms.is_classroom_owner(
        db, classroom_id, current_user.id
    ):
        raise errors.AuthorizationError("Requires owner permissions")


async def require_document_in_class(
    classroom_id: UUID,
    document_id: UUID,
    _member: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    document = await repositories.documents.get_document(db, document_id, classroom_id)

    if document.classroom_id != classroom_id:
        raise errors.NotFoundError("Document not found")

    return document


async def require_chat_member(
    chat_id: UUID,
    user: User = Depends(current_active_user),
    db: AsyncSession = Depends(get_db),
):
    chat = await db.get(Chat, chat_id)
    if chat is None:
        raise errors.NotFoundError("Chat not found")

    # replacement for require_chat_member call (cant do that bc there is no classroom_id param)
    if not await repositories.classroom_members.is_classroom_member(
        db, chat.classroom_id, user.id
    ):
        raise errors.NotFoundError("Chat not found")

    if not chat.public and chat.creator_id != user.id:
        raise errors.NotFoundError("Chat not found")

    return chat


async def require_ws_chat_member(
    chat_id: UUID,
    user: User = Depends(get_ws_user),
    db: AsyncSession = Depends(get_db),
):
    chat = await db.get(Chat, chat_id)
    if chat is None:
        raise WebSocketException(
            code=status.WS_1008_POLICY_VIOLATION, reason="Chat not found"
        )

    if not await repositories.classroom_members.is_classroom_member(
        db, chat.classroom_id, user.id
    ):
        raise WebSocketException(
            code=status.WS_1008_POLICY_VIOLATION, reason="Chat not found"
        )

    if not chat.public and chat.creator_id != user.id:
        raise WebSocketException(
            code=status.WS_1008_POLICY_VIOLATION, reason="Chat not found"
        )

    return chat


async def require_chat_owner(
    chat_id: UUID,
    user: User = Depends(current_active_user),
    db: AsyncSession = Depends(get_db),
):
    chat = await db.get(Chat, chat_id)

    if chat is None:
        raise errors.NotFoundError("Chat not found")

    # replacement for require_chat_member call (cant do that bc there is no classroom_id param)
    if not await repositories.classroom_members.is_classroom_member(
        db, chat.classroom_id, user.id
    ):
        raise errors.NotFoundError("Chat not found")

    if chat.public and not await repositories.classrooms.is_classroom_owner(
        db, chat.classroom_id, user.id
    ):
        raise errors.AuthorizationError("Requires classroom owner permissions")

    if not chat.public and user.id != chat.creator_id:
        raise errors.AuthorizationError("Requires chat creator permissions")
