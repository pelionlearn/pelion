from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import current_active_user
from auth.authorization import (
    require_classroom_member,
    require_classroom_owner,
)
from db import repositories
from db.database import get_db
from db.models import User
from exceptions import errors
from schemas.users import UserRead

router = APIRouter(prefix="/classrooms/{classroom_id}/users", tags=["ClassMembers"])


@router.get("/", response_model=list[UserRead])
async def get_members(
    classroom_id: UUID,
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.classroom_members.get_classroom_members(db, classroom_id)


@router.post("/{user_id}", response_model=UserRead)
async def add_member(
    classroom_id: UUID,
    user_id: UUID,
    _: None = Depends(require_classroom_owner),
    db: AsyncSession = Depends(get_db),
):
    await repositories.classroom_members.add_classroom_member(db, classroom_id, user_id)
    return await repositories.users.get_user(db, user_id)


@router.delete("/me")
async def leave_classroom(
    classroom_id: UUID,
    user: User = Depends(current_active_user),
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    # TODO: handle orphan if owner account is deleted, needs db model changes; nullify owner, delete classroom, or assign new owner (would require join timestamps)
    if await repositories.classrooms.is_classroom_owner(db, classroom_id, user.id):
        raise errors.AuthorizationError(
            "Owners cannot leave; delete the classroom instead"
        )

    await repositories.classroom_members.remove_classroom_member(
        db, classroom_id, user.id
    )


@router.delete("/{user_id}")
async def remove_member(
    classroom_id: UUID,
    user_id: UUID,
    _: None = Depends(require_classroom_owner),
    db: AsyncSession = Depends(get_db),
):
    await repositories.classroom_members.remove_classroom_member(
        db, classroom_id, user_id
    )
    # TODO: also needs to delete their private tutor chats
