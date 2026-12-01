from fastapi import Request
from fastapi.responses import JSONResponse
from exceptions.errors import (
    NotFoundError,
    ExternalServiceError,
    AuthorizationError
)
from sqlalchemy.exc import IntegrityError


async def not_found_handler(request: Request, error: NotFoundError):
    return JSONResponse(status_code=404, content={"detail": str(error)})

async def authorization_handler(request: Request, error: AuthorizationError):
    return JSONResponse(status_code=403, content={"detail": str(error)})

async def external_service_handler(request: Request, error: ExternalServiceError):
    return JSONResponse(status_code=503, content={"detail": str(error)})

async def integrity_error_handler(request: Request, error: IntegrityError):
    return JSONResponse(status_code=409, content={"detail": "Database resource conflict"})