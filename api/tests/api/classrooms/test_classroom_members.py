import pytest

from tests.api.support.factories import MISSING_ID, create_classroom
from tests.conftest import as_user


# TODO: refactor to use factories.add_classroom_member()
class TestAddMember:
    async def test_owner_can_add_member(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}", headers=as_user(user)
        )

        assert response.status_code == 200
        assert response.json()["id"] == str(outsider.id)

    async def test_outsider_cannot_add_member(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(outsider),
        )

        assert response.status_code == 404

    async def test_add_member_to_missing_classroom(self, client, user, outsider):
        response = await client.post(
            f"/classrooms/{MISSING_ID}/users/{outsider.id}", headers=as_user(user)
        )

        assert response.status_code == 404


class TestGetMembers:
    async def test_creator_is_automatically_member(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/users", headers=as_user(user)
        )

        assert response.status_code == 200

        members = response.json()

        assert len(members) == 1
        assert members[0]["id"] == str(user.id)

    async def test_lists_added_member(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}", headers=as_user(user)
        )

        response = await client.get(
            f"/classrooms/{classroom['id']}/users", headers=as_user(user)
        )

        assert response.status_code == 200

        members = response.json()

        assert len(members) == 2
        assert any(member["id"] == str(outsider.id) for member in members)

    async def test_missing_classroom_404(self, client, user):
        response = await client.get(
            f"/classrooms/{MISSING_ID}/users", headers=as_user(user)
        )

        assert response.status_code == 404

    async def test_outsider_404(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/users", headers=as_user(outsider)
        )

        # membership failure hidden as 404
        assert response.status_code == 404


class TestRemoveMember:
    async def test_owner_can_remove_member(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        add_response = await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(user),
        )
        assert add_response.status_code == 200

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(user),
        )
        assert response.status_code == 200

        # DELETE doesn't need to return a body, so this follow-up is justified
        follow_up = await client.get(
            f"/classrooms/{classroom['id']}/users/",
            headers=as_user(user),
        )
        assert len(follow_up.json()) == 1

    async def test_outsider_cannot_remove_member(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(user),
        )

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(outsider),
        )

        assert response.status_code == 403

    async def test_remove_idempotency(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(user),
        )

        assert response.status_code == 200


class TestLeaveClassroom:
    async def test_member_can_leave(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        add_response = await client.post(
            f"/classrooms/{classroom['id']}/users/{outsider.id}",
            headers=as_user(user),
        )
        assert add_response.status_code == 200

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/me",
            headers=as_user(outsider),
        )
        assert response.status_code == 200

        # DELETE doesn't need to return a body, so this follow-up is justified
        follow_up = await client.get(
            f"/classrooms/{classroom['id']}/users/",
            headers=as_user(user),
        )
        assert len(follow_up.json()) == 1

    async def test_owner_cannot_leave(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/me", headers=as_user(user)
        )

        assert response.status_code == 403

    async def test_outsider_cannot_leave(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.delete(
            f"/classrooms/{classroom['id']}/users/me",
            headers=as_user(outsider),
        )

        # membership failure hidden as 404
        assert response.status_code == 404


class TestValidation:
    async def test_invalid_classroom_uuid(self, client, user):
        response = await client.get(
            "classrooms/avadakedavra/users", headers=as_user(user)
        )
        assert response.status_code == 422

    async def test_invalid_user_uuid(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"classrooms/{classroom['id']}/users/not-a-uuid", headers=as_user(user)
        )
        assert response.status_code == 422
