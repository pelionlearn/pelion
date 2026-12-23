import asyncio
import os
import shutil
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from uuid import UUID

import chromadb
from fastapi import UploadFile
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_openai.embeddings import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from liteparse import LiteParse
from liteparse.types import ParseError
from pydantic import SecretStr

from db import repositories
from db.database import Session
from exceptions.errors import ExternalServiceError

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200,
    separators=["\n\n", "\n", ".", "!", "?", ";", ":", ",", " ", ""],
    keep_separator="end",
)


def document_path(document_id: UUID) -> Path:
    return Path(os.environ["STORAGE_LOCATION"]) / str(document_id)


@lru_cache
def get_chroma_client():
    return chromadb.HttpClient(os.environ["CHROMA_HOST"], 8000)


@lru_cache
def get_embeddings() -> OpenAIEmbeddings:
    return OpenAIEmbeddings(
        model=os.environ["EMBEDDING_TAG"],
        base_url=os.environ["OPENROUTER_BASE_URL"],
        api_key=SecretStr(os.environ["OPENROUTER_API_KEY"]),
        check_embedding_ctx_length=False,
        model_kwargs={"encoding_format": "float"},
        chunk_size=255,
    )


@lru_cache
def get_parser() -> LiteParse:
    return LiteParse(ocr_enabled=True, output_format="markdown")


def save_upload(file: UploadFile, destination: Path) -> int:
    with destination.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return destination.stat().st_size


def delete_file(path: Path) -> None:
    path.unlink(missing_ok=True)


def remove_document_vectors(
    chroma_client, classroom_id: UUID, document_id: UUID
) -> None:
    try:
        chroma_client.get_collection(str(classroom_id)).delete(
            where={"document_id": str(document_id)}
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "does not exist" in msg or "not found" in msg:
            return  # nothing was indexed, idempotent delete
        raise ExternalServiceError("Search/index service unavailable") from exc


def index_document(
    document_id: UUID,
    classroom_id: UUID,
    filename: str,
    *,
    chroma_client,
    embeddings,
    parser: LiteParse,
) -> None:
    path = document_path(document_id)
    try:
        text = parser.parse(str(path)).text
    except ParseError:
        text = path.read_text(errors="replace")

    chunks = text_splitter.split_text(text)
    docs = [
        Document(
            page_content=chunk,
            metadata={"source": filename, "document_id": str(document_id)},
        )
        for chunk in chunks
        if chunk.strip()
    ]
    if not docs:
        return

    vectorstore = Chroma(
        client=chroma_client,
        collection_name=str(classroom_id),
        embedding_function=embeddings,
    )
    vectorstore.add_documents(docs)


async def index_document_job(
    document_id: UUID, classroom_id: UUID, filename: str
) -> None:
    chroma_client = get_chroma_client()
    embeddings = get_embeddings()
    parser = get_parser()
    last_error = "indexing failed"
    delays = [30, 120, 600]

    for attempt in range(len(delays) + 1):
        try:
            # runs in another thread
            # async fastapi bg tasks run in the main event loop, this has blocking sync work so do it in another thread
            await asyncio.to_thread(
                index_document,
                document_id,
                classroom_id,
                filename,
                chroma_client=chroma_client,
                embeddings=embeddings,
                parser=parser,
            )
            async with Session() as db:
                await repositories.documents.set_document_index_status(
                    db,
                    document_id,
                    index_status="indexed",
                    indexed_at=datetime.now(UTC),
                    index_error=None,
                )
                await db.commit()
            return
        except Exception as exc:
            last_error = str(exc)[:500]
            if attempt < len(delays):
                await asyncio.sleep(delays[attempt])

    async with Session() as db:
        await repositories.documents.set_document_index_status(
            db, document_id, index_status="failed", index_error=last_error
        )
        await db.commit()
