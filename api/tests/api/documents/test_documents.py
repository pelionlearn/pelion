from uuid import UUID

import pytest

from services import file_storage
from tests.api.support.factories import (
    MISSING_ID,
    add_classroom_member,
    create_classroom,
    create_document,
)
from tests.conftest import as_user


@pytest.fixture
def noop_index_job(monkeypatch):
    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr("routers.documents.index_document_job", noop)


class TestCreateDocument:
    async def test_creates_document_and_stores_file(self, client, user, noop_index_job):
        classroom = (await create_classroom(client, user)).json()

        response = await create_document(client, user, classroom["id"])

        assert response.status_code == 200
        body = response.json()
        assert body["file_name"] == "notes.txt"
        assert body["content_type"] == "text/plain"
        assert body["index_status"] == "pending"
        assert body["index_error"] is None
        UUID(body["id"])
        assert file_storage.document_path(UUID(body["id"])).read_bytes() == b"hello"

    async def test_member_can_create(self, client, user, outsider, noop_index_job):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)

        response = await create_document(client, outsider, classroom["id"])

        assert response.status_code == 200

    async def test_outsider_cannot_create(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await create_document(client, outsider, classroom["id"])

        assert response.status_code == 404


class TestGetDocuments:
    async def test_member_can_list(self, client, user, outsider, noop_index_job):
        classroom = (await create_classroom(client, user)).json()
        await add_classroom_member(client, user, classroom["id"], outsider)
        created = (await create_document(client, user, classroom["id"])).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/documents/",
            headers=as_user(outsider),
        )

        assert response.status_code == 200
        assert [d["id"] for d in response.json()] == [created["id"]]

    async def test_outsider_cannot_list(self, client, user, outsider):
        classroom = (await create_classroom(client, user)).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/documents/",
            headers=as_user(outsider),
        )

        assert response.status_code == 404


class TestGetDocumentFile:
    async def test_serves_file_with_content_type(self, client, user, noop_index_job):
        classroom = (await create_classroom(client, user)).json()
        created = (
            await create_document(
                client,
                user,
                classroom["id"],
                name="x.pdf",
                content=b"%PDF-1.4",
                content_type="application/pdf",
            )
        ).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/documents/{created['id']}/file",
            headers=as_user(user),
        )

        assert response.status_code == 200
        assert response.headers["content-type"].startswith("application/pdf")
        assert b"%PDF-1.4" in response.content

    async def test_missing_document_404(self, client, user):
        classroom = (await create_classroom(client, user)).json()

        response = await client.get(
            f"/classrooms/{classroom['id']}/documents/{MISSING_ID}/file",
            headers=as_user(user),
        )

        assert response.status_code == 404


class TestDeleteDocument:
    async def test_owner_delete_removes_file(self, client, user, noop_index_job):
        classroom = (await create_classroom(client, user)).json()
        created = (await create_document(client, user, classroom["id"])).json()
        path = file_storage.document_path(UUID(created["id"]))
        assert path.exists()

        response = await client.delete(
            f"/classrooms/{classroom['id']}/documents/{created['id']}",
            headers=as_user(user),
        )

        assert response.status_code == 200
        assert not path.exists()
