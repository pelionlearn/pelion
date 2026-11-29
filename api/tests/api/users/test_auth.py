import pytest
from uuid import UUID
from db.models import User
import re
from tests.api.support.mocks import emails

VALID_PAYLOAD = {
    "name": "user",
    "email": "user@example.com",
    "password": "examplepassword",
}

class TestRegister:
    async def test_register(self, client):
        response = await client.post(
            "/auth/register",
            json=VALID_PAYLOAD
        )

        assert response.status_code == 201

    async def test_double_register(self, client):
        await client.post(
            "/auth/register",
            json=VALID_PAYLOAD
        )

        # register with same email, different name/password
        response = await client.post(
            "/auth/register",
            json={"name": "username", "email": VALID_PAYLOAD["email"], "password": "testing123"}
        )

        assert response.status_code == 400

class TestValidation:
    @pytest.mark.parametrize(
        "payload",
        [
            {"email": "a@example.com", "password": "examplepassword"},  # no name
            {"name": "user", "password": "examplepassword"},  # no email
            {"name": "user", "email": "a@example.com"},  # no password
            {},
            {
                "name": "user",
                "email": "not-an-email",
                "password": "examplepassword",
            },
        ],
    )
    async def test_invalid_payload(self, client, payload):
        response = await client.post("/auth/register", json=payload)

        assert response.status_code == 422

class TestVerifyEmail:
    async def test_request_sends_email(self, client, emails):
        register = await client.post("/auth/register", json=VALID_PAYLOAD)
        assert register.status_code == 201
        assert register.json()["is_verified"] is False

        response = await client.post(
            "/auth/request-verify-token",
            json={"email": VALID_PAYLOAD["email"]}
        )
        assert response.status_code == 202
        assert len(emails) == 1
        assert emails[0]["to"] == VALID_PAYLOAD["email"]
        assert emails[0]["subject"] == "Email Verification"
        assert "verify-email?token=" in emails[0]["content"]

    async def test_verify_token_sets_is_verified(self, client, db_session, emails):
        register = await client.post("/auth/register", json=VALID_PAYLOAD)
        user_id = UUID(register.json()["id"])

        await client.post(
            "/auth/request-verify-token",
            json={"email": VALID_PAYLOAD["email"]},
        )
        token = re.search(r"token=([^\"'<>\s]+)", emails[0]["content"]).group(1)

        response = await client.post("/auth/verify", json={"token": token})

        assert response.status_code == 200
        assert response.json()["is_verified"] is True

        # follow up with db
        db_user = await db_session.get(User, user_id)
        assert db_user.is_verified is True

    async def test_invalid_token_400(self, client):
        response = await client.post("/auth/verify", json={"token": "not-a-token"})
        assert response.status_code == 400


class TestVerificationState:
    async def test_unverified_user_cannot_authenticate(self, client):
        register = await client.post("/auth/register", json=VALID_PAYLOAD)

        response = await client.get(
            "/users/me",
            headers={"X-Test-User": register.json()["id"]}
        )

        assert response.status_code == 403