from uuid import UUID

import pytest
from fastapi import HTTPException, Request
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authentication import current_active_user
from db.base import Base
from db.database import engine, get_db
from db.models import User
from main import app

### SESSION AND CLIENT FIXTURES


@pytest.fixture
async def db_session():
    # bind a session to one connection + outer transaction; savepoint so app can call db.commit() without committing transaction
    async with engine.connect() as connection:
        transaction = await connection.begin()
        session = AsyncSession(
            bind=connection,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )

        try:
            yield session
        finally:
            await session.close()
            await transaction.rollback()


@pytest.fixture
async def client(db_session):
    async def override_get_db():
        yield db_session

    async def override_user(request: Request) -> User:
        raw_id = request.headers.get("X-Test-User")
        if raw_id is None:
            raise HTTPException(status_code=401, detail="Not authenticated")
        current = await db_session.get(User, UUID(raw_id))
        if current is None:
            raise HTTPException(status_code=401, detail="Not authenticated")
        if not current.is_verified:
            raise HTTPException(status_code=403, detail="User not verified")
        return current

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[current_active_user] = override_user

    try:
        async with AsyncClient(
            transport=ASGITransport(app), base_url="http://test", follow_redirects=True
        ) as client:
            yield client
    finally:
        app.dependency_overrides.clear()


async def make_user(db_session, email, name):
    user = User(
        email=email,
        name=name,
        hashed_password="unnecessary",
        is_active=True,
        is_verified=True,
    )
    db_session.add(user)
    await db_session.flush()
    await db_session.refresh(user)
    return user


@pytest.fixture
async def user(db_session):
    return await make_user(db_session, "user@example.com", "Owner")


@pytest.fixture
async def outsider(db_session):
    return await make_user(db_session, "outsider@example.com", "Outsider")


def as_user(user):
    return {"X-Test-User": str(user.id)}
