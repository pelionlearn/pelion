from uuid import UUID

import pytest

from db import repositories
from tests.api.support.factories import (
    MISSING_ID,
    add_classroom_member,
    create_chat,
    create_classroom,
)
from tests.conftest import as_user


class TestCreateChat:
    async def test_create_public(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await create_chat(
            client, user, classroom["id"], name="Calc 1", public=True
        )

        assert response.status_code == 200
        body = response.json()

        UUID(body["id"])
        assert body["name"] == "Calc 1"
        assert body["public"] is True

    async def test_create_private(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await create_chat(
            client, user, classroom["id"], name="My notes", public=False
        )

        assert response.status_code == 200
        body = response.json()

        UUID(body["id"])
        assert body["name"] == "My notes"
        assert body["public"] is False

    async def test_member_can_create(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        response = await create_chat(
            client, outsider, classroom["id"], name="Study group", public=True
        )

        assert response.status_code == 200

    async def test_outsider_cannot_create(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await create_chat(
            client, outsider, classroom["id"], name="Chat", public=True
        )

        assert response.status_code == 404


class TestGetChats:
    async def test_owner_gets_public_and_own_private(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        public = (
            await create_chat(client, user, classroom["id"], name="Public", public=True)
        ).json()

        private = (
            await create_chat(
                client, user, classroom["id"], name="Private", public=False
            )
        ).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/chats/",
            headers=as_user(user),
        )

        assert response.status_code == 200
        chats = response.json()

        assert {c["id"] for c in chats} == {public["id"], private["id"]}

    async def test_member_gets_public_and_own_private(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        public = (
            await create_chat(client, user, classroom["id"], name="Public", public=True)
        ).json()

        await create_chat(
            client, user, classroom["id"], name="Owner private", public=False
        )

        private = (
            await create_chat(
                client, outsider, classroom["id"], name="Member private", public=False
            )
        ).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/chats/",
            headers=as_user(outsider),
        )

        assert response.status_code == 200
        chats = response.json()

        assert {c["id"] for c in chats} == {public["id"], private["id"]}

    async def test_outsider_cannot_get(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/chats/",
            headers=as_user(outsider),
        )

        assert response.status_code == 404


class TestGetChat:
    async def test_creator_can_get_private(self, client, user):
        classroom = (await create_classroom(client, user)).json()
        chat = (await create_chat(client, user, classroom["id"], public=False)).json()

        response = await client.get(
            f"/chats/{chat['id']}",
            headers=as_user(user),
        )

        assert response.status_code == 200
        assert response.json()["id"] == chat["id"]

    async def test_member_can_get_public(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        chat = (await create_chat(client, user, classroom["id"], public=True)).json()

        response = await client.get(
            f"/chats/{chat['id']}",
            headers=as_user(outsider),
        )

        assert response.status_code == 200
        assert response.json()["id"] == chat["id"]

    async def test_member_cannot_get_others_private(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        chat = (await create_chat(client, user, classroom["id"], public=False)).json()

        response = await client.get(
            f"/chats/{chat['id']}",
            headers=as_user(outsider),
        )

        assert response.status_code == 404

    async def test_outsider_cannot_get_public(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        chat = (await create_chat(client, user, classroom["id"], public=True)).json()

        response = await client.get(
            f"/chats/{chat['id']}",
            headers=as_user(outsider),
        )

        assert response.status_code == 404

    async def test_missing_chat_404(self, client, user):
        response = await client.get(
            f"/chats/{MISSING_ID}",
            headers=as_user(user),
        )

        assert response.status_code == 404


class TestGetMessages:
    async def test_creator_can_get_private_messages(self, client, user):
        classroom = (await create_classroom(client, user)).json()
        chat = (await create_chat(client, user, classroom["id"], public=False)).json()

        response = await client.get(
            f"/chats/{chat['id']}/messages",
            headers=as_user(user),
        )

        assert response.status_code == 200
        assert response.json() == []

    async def test_member_can_get_public_messages(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        chat = (await create_chat(client, user, classroom["id"], public=True)).json()

        response = await client.get(
            f"/chats/{chat['id']}/messages",
            headers=as_user(outsider),
        )

        assert response.status_code == 200

    async def test_member_cannot_get_others_private_messages(
        self, client, user, outsider
    ):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        chat = (await create_chat(client, user, classroom["id"], public=False)).json()

        response = await client.get(
            f"/chats/{chat['id']}/messages",
            headers=as_user(outsider),
        )

        assert response.status_code == 404

    async def test_outsider_cannot_get_public_messages(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()
        chat = (await create_chat(client, user, classroom["id"], public=True)).json()

        response = await client.get(
            f"/{chat['id']}/messages",
            headers=as_user(outsider),
        )

        assert response.status_code == 404

    async def test_returns_latest_50(self, client, user, db_session):
        classroom = (await create_classroom(client, user)).json()
        chat = (await create_chat(client, user, classroom["id"])).json()

        for i in range(51):
            await repositories.chats.create_message(
                db_session, UUID(chat["id"]), user.id, "user", f"m{i}"
            )

        response = await client.get(
            f"/chats/{chat['id']}/messages",
            headers=as_user(user),
        )

        assert [m["content"] for m in response.json()] == [
            f"m{i}" for i in range(1, 51)
        ]


class TestChatValidation:
    @pytest.mark.parametrize(
        "path",
        [
            "/classrooms/asdf/chats/",
            "/classrooms/00000000-0000-0000-0000-00/chats/",
        ],
    )
    async def test_invalid_classroom_uuid(self, client, user, path):
        response = await client.get(path, headers=as_user(user))
        assert response.status_code == 422

    @pytest.mark.parametrize(
        "chat_id",
        ["asdf", "00000000-0000-0000-0000-00"],
    )
    async def test_invalid_chat_uuid(self, client, user, chat_id):

        response = await client.get(
            f"/chats/{chat_id}",
            headers=as_user(user),
        )

        assert response.status_code == 422

    @pytest.mark.parametrize(
        "payload",
        [
            {},
            {"name": "Chat"},
            {"public": True},
            {"name": 123, "public": True},
            {"name": "Chat", "public": "hello"},
        ],
    )
    async def test_invalid_create_schema(self, client, user, payload):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"/classrooms/{classroom['id']}/chats/",
            json=payload,
            headers=as_user(user),
        )

        assert response.status_code == 422
