from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class DocumentCreateRequest(BaseModel):
    file_name: str
    file_url: str


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    content_type: str | None
    size: int
    file_name: str
    file_url: str | None
    index_status: str
    indexed_at: datetime | None = None
    index_error: str | None = None
