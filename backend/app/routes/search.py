from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import SearchRequest, SearchResult
from app.security import get_current_user
from app.services.indexing_service import IndexingService
from app.services.vector_store import VectorStore


router = APIRouter(tags=["search"])


def _keyword_score(query: str, text: str) -> float:
    terms = [term.strip().lower() for term in query.split() if len(term.strip()) > 1]
    if not terms:
        return 0.0
    lowered = text.lower()
    hits = sum(lowered.count(term) for term in terms)
    coverage = sum(1 for term in terms if term in lowered) / len(terms)
    density = min(1.0, hits / max(4, len(terms) * 2))
    return round((coverage * 0.7) + (density * 0.3), 4)


def _db_chunk_rows(
    db: Session,
    user_id: int,
    collection_id: int | None,
    document_ids: list[int] | None,
    page_min: int | None,
    page_max: int | None,
):
    query = db.query(models.Chunk, models.Document, models.Collection).join(
        models.Document,
        models.Document.id == models.Chunk.document_id,
    ).join(
        models.Collection,
        models.Collection.id == models.Chunk.collection_id,
    ).filter(models.Chunk.user_id == user_id)
    if collection_id:
        query = query.filter(models.Chunk.collection_id == collection_id)
    if document_ids:
        query = query.filter(models.Chunk.document_id.in_(document_ids))
    if page_min:
        query = query.filter(models.Chunk.page_number >= page_min)
    if page_max:
        query = query.filter(models.Chunk.page_number <= page_max)
    return query.all()


def _keyword_results(
    db: Session,
    user_id: int,
    query: str,
    top_k: int,
    collection_id: int | None,
    document_ids: list[int] | None,
    page_min: int | None,
    page_max: int | None,
) -> list[dict]:
    scored = []
    for chunk, document, collection in _db_chunk_rows(db, user_id, collection_id, document_ids, page_min, page_max):
        score = _keyword_score(query, chunk.chunk_text)
        if score <= 0:
            continue
        scored.append({
            "vector_id": chunk.vector_id,
            "chunk_text": chunk.chunk_text,
            "similarity_score": score,
            "metadata": {
                "document_id": document.id,
                "collection_id": collection.id,
                "filename": document.file_name,
                "page_number": chunk.page_number,
                "chunk_index": chunk.chunk_index,
                "collection_name": collection.name,
                "created_at": chunk.created_at.isoformat() if chunk.created_at else None,
                "retrieval_score": score,
                "keyword_score": score,
                "retrieval_mode": "keyword",
            },
        })
    return sorted(scored, key=lambda item: item["similarity_score"], reverse=True)[:top_k]


def _hydrate_vector_metadata(db: Session, user_id: int, items: list[dict], mode: str) -> list[dict]:
    if not items:
        return items
    vector_ids = [item["vector_id"] for item in items]
    rows = db.query(models.Chunk, models.Collection).join(
        models.Collection,
        models.Collection.id == models.Chunk.collection_id,
    ).filter(models.Chunk.user_id == user_id, models.Chunk.vector_id.in_(vector_ids)).all()
    by_vector_id = {chunk.vector_id: (chunk, collection) for chunk, collection in rows}
    for item in items:
        chunk, collection = by_vector_id.get(item["vector_id"], (None, None))
        metadata = item.setdefault("metadata", {})
        if chunk:
            metadata["chunk_index"] = chunk.chunk_index
            metadata["created_at"] = chunk.created_at.isoformat() if chunk.created_at else None
        if collection:
            metadata["collection_name"] = collection.name
        metadata["retrieval_score"] = round(item.get("similarity_score", 0), 4)
        metadata["retrieval_mode"] = mode
    return items


def _filter_results(items: list[dict], threshold: float | None, page_min: int | None, page_max: int | None) -> list[dict]:
    filtered = []
    for item in items:
        metadata = item.get("metadata", {})
        page = int(metadata.get("page_number") or 0)
        score = float(item.get("similarity_score") or 0)
        if threshold is not None and score < threshold:
            continue
        if page_min is not None and page < page_min:
            continue
        if page_max is not None and page > page_max:
            continue
        filtered.append(item)
    return filtered


@router.post("/search", response_model=list[SearchResult])
def semantic_search(
    request: SearchRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if request.collection_id:
        collection = db.query(models.Collection).filter(
            models.Collection.id == request.collection_id,
            models.Collection.user_id == user.id,
        ).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
    IndexingService().ensure_user_index(db, user.id)
    mode = (request.mode or "semantic").lower()
    vector_store = VectorStore()
    if mode == "keyword":
        results = _filter_results(_keyword_results(
            db,
            user.id,
            request.query,
            request.top_k,
            request.collection_id,
            request.document_ids,
            request.page_min,
            request.page_max,
        ), request.similarity_threshold, request.page_min, request.page_max)
    else:
        semantic_results = vector_store.search(
            user_id=user.id,
            query=request.query,
            top_k=min(20, max(request.top_k * 3, request.top_k)),
            collection_id=request.collection_id,
            document_ids=request.document_ids,
        )
        semantic_results = _hydrate_vector_metadata(db, user.id, semantic_results, mode)
        if mode == "hybrid":
            keyword_results = _keyword_results(
                db,
                user.id,
                request.query,
                min(20, max(request.top_k * 3, request.top_k)),
                request.collection_id,
                request.document_ids,
                request.page_min,
                request.page_max,
            )
            combined = {}
            for item in semantic_results:
                combined[item["vector_id"]] = item
                item["metadata"]["semantic_score"] = item["similarity_score"]
            for item in keyword_results:
                existing = combined.get(item["vector_id"])
                if existing:
                    semantic = float(existing.get("similarity_score") or 0)
                    keyword = float(item.get("similarity_score") or 0)
                    fused = (semantic * 0.68) + (keyword * 0.32)
                    existing["similarity_score"] = round(fused, 4)
                    existing["metadata"]["keyword_score"] = keyword
                    existing["metadata"]["retrieval_score"] = round(fused, 4)
                    existing["metadata"]["retrieval_mode"] = "hybrid"
                else:
                    item["similarity_score"] = round(float(item["similarity_score"]) * 0.72, 4)
                    item["metadata"]["retrieval_score"] = item["similarity_score"]
                    item["metadata"]["retrieval_mode"] = "hybrid"
                    combined[item["vector_id"]] = item
            results = sorted(combined.values(), key=lambda item: item["similarity_score"], reverse=True)
        else:
            results = semantic_results
        results = _filter_results(results, request.similarity_threshold, request.page_min, request.page_max)[:request.top_k]
    return [
        SearchResult(
            vector_id=item["vector_id"],
            document_id=item["metadata"].get("document_id"),
            collection_id=item["metadata"].get("collection_id"),
            filename=item["metadata"].get("filename", "Unknown PDF"),
            page_number=item["metadata"].get("page_number") or 0,
            similarity_score=round(item["similarity_score"], 4),
            chunk_preview=item["chunk_text"][:900],
            metadata=item["metadata"],
        )
        for item in results
    ]
