from sqlalchemy.orm import Session
from sqlalchemy import func
import logging

from app import models
from app.services.vector_store import VectorStore

logger = logging.getLogger(__name__)


class IndexingService:
    def __init__(self):
        self.vector_store = VectorStore()

    def reindex_user(self, db: Session, user_id: int) -> int:
        documents = db.query(models.Document).filter(models.Document.user_id == user_id).all()
        indexed = 0
        for document in documents:
            chunks = db.query(models.Chunk).filter(
                models.Chunk.user_id == user_id,
                models.Chunk.document_id == document.id,
            ).order_by(models.Chunk.chunk_index.asc()).all()
            payload = [
                {
                    "vector_id": chunk.vector_id,
                    "page_number": chunk.page_number,
                    "chunk_index": chunk.chunk_index,
                    "chunk_text": chunk.chunk_text,
                }
                for chunk in chunks
            ]
            self.vector_store.add_chunks(
                user_id=user_id,
                collection_id=document.collection_id,
                document_id=document.id,
                filename=document.file_name,
                chunks=payload,
            )
            indexed += len(payload)
            logger.info("document_reindexed user_id=%s document_id=%s chunks=%s", user_id, document.id, len(payload))
        logger.info("user_reindex_done user_id=%s chunks_seen=%s vectors_now=%s", user_id, indexed, self.vector_store.count_user_vectors(user_id))
        return indexed

    def ensure_user_index(self, db: Session, user_id: int) -> dict:
        db_chunks = db.query(func.count(models.Chunk.id)).filter(models.Chunk.user_id == user_id).scalar() or 0
        vector_chunks = self.vector_store.count_user_vectors(user_id)
        repaired = False
        if db_chunks and vector_chunks < db_chunks:
            self.reindex_user(db, user_id)
            vector_chunks = self.vector_store.count_user_vectors(user_id)
            repaired = True
        status = {"db_chunks": db_chunks, "vector_chunks": vector_chunks, "repaired": repaired}
        logger.info("index_status user_id=%s status=%s", user_id, status)
        return status
