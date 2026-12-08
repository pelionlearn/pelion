from uuid import UUID

from pydantic import BaseModel


class DocumentCreateRequest(BaseModel):
    file_name: str
    file_url: str


class DocumentResponse(BaseModel):
    id: UUID
    content_type: str | None
    size: int
    file_name: str
    file_url: str | None
