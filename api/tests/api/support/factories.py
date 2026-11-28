import pytest
from tests.conftest import as_user

MISSING_ID = "00000000-0000-0000-0000-000000000000"

async def create_classroom(client, user, name="Computer Science", color="#00FF00"):
    response = await client.post(
        "/classrooms/", json={"name": name, "color": color}, headers=as_user(user)
    )
    return response