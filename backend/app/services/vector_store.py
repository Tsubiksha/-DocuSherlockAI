import logging
import os

os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")
os.environ.setdefault("CHROMA_TELEMETRY_DISABLED", "1")
os.environ.setdefault("POSTHOG_DISABLED", "1")

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.config import get_settings
from app.services.embedding_service import EmbeddingService

logger = logging.getLogger(__name__)
for logger_name in (
    "chromadb.telemetry",
    "chromadb.telemetry.product",
    "chromadb.telemetry.product.posthog",
):
    telemetry_logger = logging.getLogger(logger_name)
    telemetry_logger.setLevel(logging.CRITICAL)
    telemetry_logger.disabled = True


class VectorStore:
    def __init__(self):
        self.settings = get_settings()
        self.embedding_service = EmbeddingService()
        self.client = chromadb.PersistentClient(
            path=str(self.settings.vector_db_dir),
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.client.get_or_create_collection(
            name=self.settings.chroma_collection,
            metadata={"hnsw:space": "cosine"},
        )
        logger.info("chroma_ready path=%s collection=%s", self.settings.vector_db_dir, self.settings.chroma_collection)

    def add_chunks(self, user_id: int, collection_id: int, document_id: int, filename: str, chunks: list[dict]) -> None:
        if not chunks:
            logger.info("chroma_add_skipped reason=no_chunks user_id=%s document_id=%s", user_id, document_id)
            return
        original_count = len(chunks)
        existing_ids = set()
        try:
            existing = self.collection.get(ids=[chunk["vector_id"] for chunk in chunks], include=[])
            existing_ids = set(existing.get("ids", []))
        except Exception:
            existing_ids = set()
        chunks = [chunk for chunk in chunks if chunk["vector_id"] not in existing_ids]
        if not chunks:
            logger.info("chroma_add_skipped reason=already_indexed user_id=%s document_id=%s chunks=%s", user_id, document_id, original_count)
            return
        embeddings = self.embedding_service.embed_texts([chunk["chunk_text"] for chunk in chunks])
        self.collection.add(
            ids=[chunk["vector_id"] for chunk in chunks],
            embeddings=embeddings,
            documents=[chunk["chunk_text"] for chunk in chunks],
            metadatas=[{
                "user_id": user_id,
                "collection_id": collection_id,
                "document_id": document_id,
                "filename": filename,
                "page_number": chunk["page_number"],
                "chunk_index": chunk["chunk_index"],
            } for chunk in chunks],
        )
        logger.info(
            "chroma_vectors_inserted user_id=%s collection_id=%s document_id=%s filename=%s requested=%s inserted=%s embeddings=%s",
            user_id,
            collection_id,
            document_id,
            filename,
            original_count,
            len(chunks),
            len(embeddings),
        )

    def has_user_vectors(self, user_id: int) -> bool:
        try:
            result = self.collection.get(where={"user_id": user_id}, limit=1, include=[])
            return bool(result.get("ids"))
        except Exception:
            return False

    def count_user_vectors(self, user_id: int, collection_id: int | None = None, document_ids: list[int] | None = None) -> int:
        where = self._where(user_id, collection_id, document_ids)
        try:
            result = self.collection.get(where=where, include=[])
            return len(result.get("ids", []))
        except Exception:
            logger.exception("chroma_count_failed user_id=%s collection_id=%s document_ids=%s", user_id, collection_id, document_ids)
            return 0

    def _where(self, user_id: int, collection_id: int | None = None, document_ids: list[int] | None = None) -> dict:
        filters = [{"user_id": int(user_id)}]
        if collection_id:
            filters.append({"collection_id": int(collection_id)})
        if document_ids:
            filters.append({"document_id": {"$in": [int(document_id) for document_id in document_ids]}})
        return filters[0] if len(filters) == 1 else {"$and": filters}

    def search(
        self,
        user_id: int,
        query: str,
        top_k: int,
        collection_id: int | None = None,
        document_ids: list[int] | None = None,
    ) -> list[dict]:
        where = self._where(user_id, collection_id, document_ids)
        logger.info("retrieval_start user_id=%s collection_id=%s document_ids=%s top_k=%s query=%r", user_id, collection_id, document_ids, top_k, query[:120])
        results = self.collection.query(
            query_embeddings=[self.embedding_service.embed_query(query)],
            n_results=max(top_k, 8),
            where=where,
            include=["documents", "metadatas", "distances"],
        )
        output = []
        ids = results.get("ids", [[]])[0]
        documents = results.get("documents", [[]])[0]
        metadatas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]
        for vector_id, document, metadata, distance in zip(ids, documents, metadatas, distances):
            # Cosine distance is 0 for identical and usually <= 2. Convert to a readable confidence.
            similarity = max(0.0, min(1.0, 1.0 - (float(distance) / 2.0)))
            output.append({
                "vector_id": vector_id,
                "chunk_text": document,
                "metadata": metadata,
                "similarity_score": similarity,
            })
        logger.info(
            "retrieval_done user_id=%s collection_id=%s document_ids=%s returned=%s top_score=%s",
            user_id,
            collection_id,
            document_ids,
            len(output),
            round(output[0]["similarity_score"], 4) if output else None,
        )
        return output[:top_k]

    def delete_document_vectors(self, user_id: int, document_id: int) -> None:
        where = {"$and": [{"user_id": int(user_id)}, {"document_id": int(document_id)}]}
        try:
            existing = self.collection.get(where=where, include=[])
            ids = existing.get("ids", [])
            if ids:
                self.collection.delete(ids=ids)
            logger.info("chroma_document_vectors_deleted user_id=%s document_id=%s deleted=%s", user_id, document_id, len(ids))
        except Exception:
            logger.exception("chroma_document_delete_failed user_id=%s document_id=%s", user_id, document_id)
            raise

    def delete_collection_vectors(self, user_id: int, collection_id: int) -> None:
        self.collection.delete(where={"$and": [{"user_id": user_id}, {"collection_id": collection_id}]})

    def update_document_collection(self, user_id: int, document_id: int, collection_id: int) -> int:
        where = {"$and": [{"user_id": int(user_id)}, {"document_id": int(document_id)}]}
        try:
            existing = self.collection.get(where=where, include=["metadatas"])
            ids = existing.get("ids", [])
            metadatas = existing.get("metadatas", [])
            if not ids:
                logger.info("chroma_document_metadata_update_skipped user_id=%s document_id=%s reason=no_vectors", user_id, document_id)
                return 0
            updated = [{**metadata, "collection_id": int(collection_id)} for metadata in metadatas]
            self.collection.update(ids=ids, metadatas=updated)
            logger.info(
                "chroma_document_collection_updated user_id=%s document_id=%s collection_id=%s vectors=%s",
                user_id,
                document_id,
                collection_id,
                len(ids),
            )
            return len(ids)
        except Exception:
            logger.exception("chroma_document_metadata_update_failed user_id=%s document_id=%s", user_id, document_id)
            raise
