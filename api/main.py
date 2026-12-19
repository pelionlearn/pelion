from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError

from auth.authentication import OAUTH_SECRET, auth_backend, fastapi_users, google_client
from exceptions import errors, handlers
from routers import (
    chats,
    chats_websockets,
    classroom_members,
    classrooms,
    coref,
    documents,
    invitations,
    users,
)
from schemas.users import UserCreate, UserRead

app = FastAPI(root_path="/api")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8080",
        "https://pelion.jeremyseq.dev",
        "https://pelionlearn.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(errors.NotFoundError, handlers.not_found_handler)
app.add_exception_handler(errors.AuthorizationError, handlers.authorization_handler)
app.add_exception_handler(errors.NotFoundError, handlers.not_found_handler)
app.add_exception_handler(
    errors.ExternalServiceError, handlers.external_service_handler
)
app.add_exception_handler(IntegrityError, handlers.integrity_error_handler)

# users route with fastapi users
# app.include_router(
#     fastapi_users.get_users_router(UserRead, UserUpdate),
#     prefix="/users",
#     tags=["Users"],
# )

# general db routes
app.include_router(users.router)
app.include_router(classrooms.router)
app.include_router(documents.router)
app.include_router(classroom_members.router)
app.include_router(chats.router)
app.include_router(chats_websockets.router)
app.include_router(invitations.router)

# /auth/login + logout
app.include_router(
    fastapi_users.get_auth_router(auth_backend), prefix="/auth", tags=["Auth"]
)

# /auth/register
app.include_router(
    fastapi_users.get_register_router(UserRead, UserCreate),
    prefix="/auth",
    tags=["Auth"],
)

# google oauth
app.include_router(
    fastapi_users.get_oauth_router(
        oauth_client=google_client,
        backend=auth_backend,
        state_secret=OAUTH_SECRET,
        associate_by_email=True,
        is_verified_by_default=True,
    ),
    prefix="/auth/google",
    tags=["Google OAuth"],
)

app.include_router(
    fastapi_users.get_verify_router(UserRead), prefix="/auth", tags=["Auth"]
)
app.include_router(
    fastapi_users.get_reset_password_router(), prefix="/auth", tags=["Auth"]
)

# coreference resolution api
app.include_router(coref.router)


@app.get("/")
async def root():
    return {"status": "API is running"}
