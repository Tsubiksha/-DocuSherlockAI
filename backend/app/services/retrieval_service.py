from app.services.vector_store import VectorStore


class RetrievalService:
    def __init__(self):
        self.vector_store = VectorStore()

    def retrieve(self, user_id: int, query: str, top_k: int, collection_id: int | None = None, document_ids: list[int] | None = None):
        return self.vector_store.search(user_id=user_id, query=query, top_k=top_k, collection_id=collection_id, document_ids=document_ids)
