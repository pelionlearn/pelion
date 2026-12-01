from uuid import UUID
from tests.conftest import as_user
from tests.api.support.factories import create_classroom, MISSING_ID
from db.repositories.invitations import create_invitation as create_invitation_record
from datetime import timedelta

class TestCreateInvitation:
    async def test_owner_can_create(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"/classrooms/{classroom["id"]}/invitations",
            headers=as_user(user)
        )

        assert response.status_code == 200

        # response constraint: has to be a single UUID
        UUID(response.json())

    async def test_outsider_cannot_create(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.post(
            f"/classrooms/{classroom["id"]}/invitations",
            headers=as_user(outsider)
        )

        # TODO: needs to be 404 to hide classroom existence
        assert response.status_code == 403

    async def test_missing_classroom_404(self, client, user):
        response = await client.post(
            f"/classrooms/{MISSING_ID}/invitations",
            headers=as_user(user)
        )
        assert response.status_code == 404

class TestRedeemInvitation:
    async def test_outsider_can_redeem(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        create_response = await client.post(
            f"/classrooms/{classroom["id"]}/invitations",
            headers=as_user(user)
        )
        invitation_id = UUID(create_response.json())

        response = await client.post(
            f"/invitations/{invitation_id}/redeem",
            headers=as_user(outsider)
        )

        assert response.status_code == 200

        # verify new membership through follow up get
        follow_up = await client.get(
            f"/classrooms/{classroom["id"]}/users",
            headers=as_user(user)
        )

        assert follow_up.status_code == 200
        assert any(member["id"] == str(outsider.id) for member in follow_up.json())

    async def test_missing_invitation_404(self, client, outsider):
        response = await client.post(
            f"/invitations/{MISSING_ID}/redeem",
            headers=as_user(outsider)
        )
        assert response.status_code == 404

    async def test_expired_invitation_404(self, client, user, outsider, db_session):
        classroom = (await create_classroom(client, user)).json()

        # create an already expired invitation using direct db access
        invitation = await create_invitation_record(
            db_session,
            UUID(classroom["id"]),
            expires_in=timedelta(seconds=-1)
        )

        response = await client.post(
            f"/invitations/{invitation.id}/redeem",
            headers=as_user(outsider)
        )

        assert response.status_code == 404

class TestValidation:
    async def test_invalid_invitation_uuid(self, client, outsider):
        response = await client.post(
            "/invitations/not-a-uuid/redeem",
            headers=as_user(outsider),
        )

        assert response.status_code == 422