from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from auth.authorization import (
    require_classroom_member,
    require_classroom_owner,
    require_document_in_class,
)
from db import repositories
from db.database import get_db
from schemas.documents import DocumentResponse
from services.file_storage import (
    delete_file,
    document_path,
    get_chroma_client,
    index_document_job,
    remove_document_vectors,
    save_upload,
)

router = APIRouter(prefix="/classrooms/{classroom_id}/documents", tags=["Documents"])


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    classroom_id: UUID,
    document_id: UUID,
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.documents.get_document(db, document_id, classroom_id)


@router.get("/{document_id}/file")
async def get_document_file(
    classroom_id: UUID,
    document_id: UUID,
    _: None = Depends(require_document_in_class),
    db: AsyncSession = Depends(get_db),
):
    doc = await repositories.documents.get_document(db, document_id, classroom_id)
    file_path = document_path(doc.id)
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(
        file_path,
        media_type=doc.content_type or "application/octet-stream",
        filename=doc.file_name,
        content_disposition_type="inline",
    )


@router.get("/", response_model=list[DocumentResponse])
async def get_documents(
    classroom_id: UUID,
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    return await repositories.documents.get_class_documents(db, classroom_id)


@router.post("/", response_model=DocumentResponse)
async def create_document(
    classroom_id: UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    _: None = Depends(require_classroom_member),
    db: AsyncSession = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="File name is required")

    doc = await repositories.documents.create_document(
        db, file.filename, None, file.content_type, 0, classroom_id
    )

    path = document_path(doc.id)
    try:
        doc.size = save_upload(file, path)
    except Exception:
        delete_file(path)
        raise HTTPException(status_code=500, detail="Failed to store file")

    await db.commit()  # commit before scheduling: bg job uses its own Session and won't see an uncommitted row

    # start ocr indexing background task
    # TODO: replace with redis/queue and workers
    background_tasks.add_task(index_document_job, doc.id, classroom_id, doc.file_name)

    return doc


@router.delete("/{document_id}")
async def delete_document(
    classroom_id: UUID,
    document_id: UUID,
    _: None = Depends(require_classroom_owner),
    chroma_client=Depends(get_chroma_client),
    db: AsyncSession = Depends(get_db),
):
    doc = await repositories.documents.get_document(db, document_id, classroom_id)
    remove_document_vectors(chroma_client, classroom_id, document_id)
    # TODO: remove any running bg tasks for this document, requirees redis upgrade first
    delete_file(document_path(doc.id))
    await repositories.documents.delete_document(db, document_id, classroom_id)
