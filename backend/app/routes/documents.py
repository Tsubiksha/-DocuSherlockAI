import shutil
import uuid
from pathlib import Path
import logging

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app import models
from app.config import get_settings
from app.database import get_db
from app.schemas import DocumentOut, DocumentUpdate, UploadResponse
from app.security import get_current_user
from app.services.chunker import TextChunker
from app.services.indexing_service import IndexingService
from app.services.pdf_loader import PDFLoader
from app.services.vector_store import VectorStore


router = APIRouter(prefix="/documents", tags=["documents"])
logger = logging.getLogger(__name__)


def document_out(document: models.Document) -> DocumentOut:
    return DocumentOut(
        id=document.id,
        collection_id=document.collection_id,
        title=document.title,
        file_name=document.file_name,
        file_path=document.file_path,
        filename=document.file_name,
        filepath=document.file_path,
        total_pages=document.total_pages,
        status=document.status,
        created_at=document.created_at,
        uploaded_at=document.created_at,
        total_chunks=document.chunk_count,
    )


def ensure_collection(db: Session, user_id: int, collection_id: int | None) -> models.Collection:
    if collection_id:
        collection = db.query(models.Collection).filter(
            models.Collection.id == collection_id,
            models.Collection.user_id == user_id,
        ).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
        return collection
    collection = db.query(models.Collection).filter(
        models.Collection.user_id == user_id,
        models.Collection.name == "General",
    ).first()
    if collection:
        return collection
    collection = models.Collection(user_id=user_id, name="General", description="Default document collection")
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection


@router.post("/upload", response_model=UploadResponse)
async def upload_documents(
    files: list[UploadFile] = File(...),
    collection_id: int | None = Form(default=None),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    collection = ensure_collection(db, user.id, collection_id)
    settings = get_settings()
    uploaded = []
    total_chunks = 0

    for file in files:
        if not (file.filename or "").lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail=f"{file.filename} is not a PDF")
        if file.size and file.size > settings.max_upload_mb * 1024 * 1024:
            raise HTTPException(status_code=413, detail=f"{file.filename} exceeds {settings.max_upload_mb} MB")
        safe_name = Path(file.filename or "document.pdf").name
        stored_path = settings.upload_dir / f"{uuid.uuid4().hex}.pdf"
        with stored_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        document = models.Document(
            user_id=user.id,
            collection_id=collection.id,
            title=Path(safe_name).stem,
            file_name=safe_name,
            file_path=str(stored_path),
            total_pages=0,
            status="processing",
        )
        db.add(document)
        db.commit()
        db.refresh(document)

        pages = PDFLoader().load(stored_path)
        chunks = TextChunker().chunk_pages(pages, user_id=user.id, collection_id=collection.id, document_id=document.id)
        document.total_pages = len(pages)
        document.status = "indexed"
        document.chunk_count = len(chunks)
        for chunk in chunks:
            db.add(models.Chunk(
                user_id=user.id,
                document_id=document.id,
                collection_id=collection.id,
                page_number=chunk["page_number"],
                chunk_index=chunk["chunk_index"],
                chunk_text=chunk["chunk_text"],
                vector_id=chunk["vector_id"],
            ))
        db.commit()
        VectorStore().add_chunks(user.id, collection.id, document.id, document.file_name, chunks)
        db.refresh(document)
        logger.info(
            "document_indexed user_id=%s collection_id=%s document_id=%s file=%s pages=%s chunks=%s",
            user.id,
            collection.id,
            document.id,
            document.file_name,
            document.total_pages,
            document.chunk_count,
        )
        uploaded.append(document_out(document))
        total_chunks += len(chunks)

    return UploadResponse(documents=uploaded, chunks_created=total_chunks, message="Documents uploaded and indexed")


@router.get("", response_model=list[DocumentOut])
def list_documents(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    documents = db.query(models.Document).filter(models.Document.user_id == user.id).order_by(models.Document.created_at.desc()).all()
    return [document_out(document) for document in documents]


@router.post("/reindex")
def reindex_documents(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    indexed = IndexingService().reindex_user(db, user.id)
    vector_count = VectorStore().count_user_vectors(user.id)
    return {"message": "Reindex complete", "chunks_indexed": indexed, "vector_count": vector_count}


@router.get("/index/status")
def index_status(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return IndexingService().ensure_user_index(db, user.id)


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    document = db.query(models.Document).filter(models.Document.id == document_id, models.Document.user_id == user.id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return document_out(document)


@router.get("/{document_id}/download")
def download_document(document_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    document = db.query(models.Document).filter(models.Document.id == document_id, models.Document.user_id == user.id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    path = Path(document.file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Uploaded file is missing")
    return FileResponse(path, media_type="application/pdf", filename=document.file_name)


@router.patch("/{document_id}", response_model=DocumentOut)
def update_document(
    document_id: int,
    payload: DocumentUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    document = db.query(models.Document).filter(models.Document.id == document_id, models.Document.user_id == user.id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    if payload.title is not None:
        document.title = payload.title.strip()

    if payload.collection_id is not None and payload.collection_id != document.collection_id:
        collection = db.query(models.Collection).filter(
            models.Collection.id == payload.collection_id,
            models.Collection.user_id == user.id,
        ).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
        document.collection_id = collection.id
        db.query(models.Chunk).filter(
            models.Chunk.document_id == document.id,
            models.Chunk.user_id == user.id,
        ).update({"collection_id": collection.id})
        VectorStore().update_document_collection(user.id, document.id, collection.id)

    db.commit()
    db.refresh(document)
    return document_out(document)


@router.delete("/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    document = db.query(models.Document).filter(models.Document.id == document_id, models.Document.user_id == user.id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    VectorStore().delete_document_vectors(user.id, document.id)
    file_path = Path(document.file_path)
    db.delete(document)
    db.commit()
    try:
        if file_path.exists():
            file_path.unlink()
    except OSError:
        logger.warning("document_file_delete_failed user_id=%s document_id=%s path=%s", user.id, document_id, file_path)
    return {"message": "Document deleted", "document_id": document_id}
