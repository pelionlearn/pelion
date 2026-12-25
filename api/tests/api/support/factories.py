import io

import pytest

from db.models import User
from tests.conftest import as_user

MISSING_ID = "00000000-0000-0000-0000-000000000000"


async def create_classroom(
    client, user: User, name="Computer Science", color="#00FF00"
):
    response = await client.post(
        "/classrooms/", json={"name": name, "color": color}, headers=as_user(user)
    )
    return response


async def create_chat(
    client,
    creator: User,
    classroom_id,
    name="Test chat",
    public=True,
):
    return await client.post(
        f"/classrooms/{classroom_id}/chats/",
        json={"name": name, "public": public},
        headers=as_user(creator),
    )


async def add_classroom_member(client, user: User, classroom_id, member: User):
    response = await client.post(
        f"/classrooms/{classroom_id}/users/{member.id}", headers=as_user(user)
    )
    return response


async def create_document(
    client,
    user: User,
    classroom_id,
    *,
    name="notes.txt",
    content=b"hello",
    content_type="text/plain",
):
    return await client.post(
        f"/classrooms/{classroom_id}/documents/",
        files={"file": (name, io.BytesIO(content), content_type)},
        headers=as_user(user),
    )

