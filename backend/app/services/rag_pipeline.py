import json
import re

from sqlalchemy.orm import Session

from app import models
from app.config import get_settings
from app.schemas import ChatAskResponse, ChatMessageOut, ChatSessionOut, CitationOut
from app.services.model_router_service import ModelRouterService
from app.services.indexing_service import IndexingService
from app.services.ollama_service import OllamaConnectionError, OllamaService
from app.services.vector_store import VectorStore
from app.services.web_search_service import WebSearchService


INSUFFICIENT_ANSWER = "The uploaded documents do not contain enough information to answer this question."
MIN_DOCUMENT_CITATION_SCORE = 0.5


class RAGPipeline:
    def __init__(self):
        self.settings = get_settings()
        self.vector_store = VectorStore()
        self.ollama = OllamaService()
        self.web_search = WebSearchService()
        self.router = ModelRouterService()

    def answer(
        self,
        db: Session,
        user: models.User,
        question: str,
        session_id: int | None = None,
        collection_id: int | None = None,
        document_ids: list[int] | None = None,
        model: str | None = None,
        mode: str = "auto",
    ) -> ChatAskResponse:
        session = self._get_or_create_session(db, user, session_id, collection_id, question)
        active_collection_id = collection_id if collection_id is not None else session.collection_id
        resolved_mode = self.router.classify_mode(question, mode)
        if resolved_mode == "selected_documents" and not document_ids:
            resolved_mode = "all_documents"
        selected_model = self.router.select_model(resolved_mode, model)
        use_docs = resolved_mode in {"local_documents", "all_documents", "collection", "selected_documents", "hybrid", "coding"}
        use_web = resolved_mode in {"web_search", "hybrid"}
        retrieved = []
        if use_docs:
            IndexingService().ensure_user_index(db, user.id)
            retrieved = self.vector_store.search(
                user_id=user.id,
                query=question,
                top_k=max(self.settings.retrieval_top_k, 8),
                collection_id=active_collection_id,
                document_ids=document_ids,
            )
            if not retrieved and active_collection_id:
                retrieved = self.vector_store.search(
                    user_id=user.id,
                    query=question,
                    top_k=8,
                    collection_id=None,
                    document_ids=document_ids,
                )
            retrieved = self._rerank(question, retrieved)[:8]
        doc_threshold = max(float(self.settings.low_confidence_threshold), MIN_DOCUMENT_CITATION_SCORE)
        relevant_docs = self._relevant_documents(retrieved, doc_threshold)
        confidence = max([item["similarity_score"] for item in relevant_docs], default=0.0)
        if resolved_mode == "web_search":
            relevant_docs = []
            retrieved = []
            confidence = 0.0
        if confidence < self.settings.low_confidence_threshold and resolved_mode in {"auto", "all_documents", "local_documents"}:
            use_web = self.settings.web_search_enabled
            resolved_mode = "hybrid" if relevant_docs else "web_search"
        if resolved_mode == "hybrid" and not relevant_docs:
            resolved_mode = "web_search"
        web_results = self.web_search.search(question) if use_web else []
        web_sources = self._web_sources(web_results)
        citations = self._citations(relevant_docs)
        context = self._format_context(relevant_docs)
        web_context = self.web_search.format_context(web_results)
        if not context and not web_context:
            answer = INSUFFICIENT_ANSWER
            selected_model = selected_model
            combined_context = ""
        else:
            answer = None
        prompt = f"""
SYSTEM:
You are DocuSherlock AI, an AI document assistant.
Query mode: {resolved_mode}
Answer ONLY using the source context provided below.
Use document context only when it is relevant. Use web context for web_search mode and for current/latest questions.
If context is partially relevant, still help by explaining what the context supports and what remains uncertain.
If the retrieved context truly contains no evidence, respond exactly:
{INSUFFICIENT_ANSWER}

INSTRUCTIONS:
- Synthesize across chunks.
- Use polished, concise, professional chatbot language.
- Start with the direct answer, then add brief supporting detail when useful.
- Format the answer cleanly using short Markdown-style sections and bullets.
- Prefer this structure when appropriate:
  **Answer**
  A concise direct answer.
  **Key points**
  - Important point
  - Important point
  **Notes**
  Any uncertainty or limitation, only if needed.
- Do not invent facts beyond the context.
- Do not paste or repeat long source chunks in the answer.
- Do not include a separate citations section in the answer body; citations are shown by the interface.
- If only web context is provided, do not mention uploaded PDFs or document pages.
- If only document context is provided, do not claim current web knowledge.
- Mention source filenames/pages naturally only when it improves clarity.
- Avoid saying you could not retrieve context if chunks are provided.

QUESTION:
{question}
"""
        if answer is None:
            combined_context = f"Document Context:\n{context or 'No relevant document context.'}\n\nWeb Context:\n{web_context or 'No web context.'}"
            try:
                answer = self.ollama.generate(model=selected_model, prompt=prompt, context=combined_context)
            except OllamaConnectionError:
                fallback_model = self.router.fallback_model()
                if selected_model == fallback_model:
                    raise
                selected_model = fallback_model
                answer = self.ollama.generate(model=selected_model, prompt=prompt, context=combined_context)
        if not answer:
            answer = INSUFFICIENT_ANSWER

        user_message = models.ChatMessage(session_id=session.id, role="user", content=question)
        assistant_message = models.ChatMessage(
            session_id=session.id,
            role="assistant",
            content=answer,
            citations=json.dumps([citation.model_dump() for citation in citations + web_sources]),
        )
        if session.title == "New Chat":
            session.title = question[:80]
        db.add_all([user_message, assistant_message])
        db.commit()
        db.refresh(session)

        return ChatAskResponse(
            session=self._session_out(session),
            answer=answer,
            citations=citations,
            web_sources=web_sources,
            confidence_score=round(confidence, 4),
            mode=resolved_mode,
            model=selected_model,
            retrieval_preview=citations,
        )

    def _get_or_create_session(
        self,
        db: Session,
        user: models.User,
        session_id: int | None,
        collection_id: int | None,
        question: str,
    ) -> models.ChatSession:
        if session_id:
            session = db.query(models.ChatSession).filter(
                models.ChatSession.id == session_id,
                models.ChatSession.user_id == user.id,
            ).first()
            if session:
                return session
        session = models.ChatSession(
            user_id=user.id,
            collection_id=collection_id,
            title=question[:80] if question else "New Chat",
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        return session

    def _format_context(self, retrieved: list[dict]) -> str:
        if not retrieved:
            return ""
        blocks = []
        for index, item in enumerate(retrieved, start=1):
            meta = item["metadata"]
            blocks.append(
                f"[DOC-{index}] Filename: {meta.get('filename')} | Page: {meta.get('page_number')} | "
                f"Similarity: {item['similarity_score']:.3f}\n{item['chunk_text']}"
            )
        return "\n\n---\n\n".join(blocks)

    def _rerank(self, question: str, retrieved: list[dict]) -> list[dict]:
        query_terms = set(re.findall(r"[a-zA-Z][a-zA-Z0-9-]{3,}", question.lower()))
        if not query_terms:
            return retrieved
        for item in retrieved:
            chunk_terms = set(re.findall(r"[a-zA-Z][a-zA-Z0-9-]{3,}", item["chunk_text"].lower()))
            overlap = len(query_terms & chunk_terms) / max(len(query_terms), 1)
            item["rerank_score"] = item["similarity_score"] + (overlap * 0.15)
        return sorted(retrieved, key=lambda item: item.get("rerank_score", item["similarity_score"]), reverse=True)

    def _relevant_documents(self, retrieved: list[dict], threshold: float) -> list[dict]:
        return [item for item in retrieved if float(item.get("similarity_score") or 0) >= threshold]

    def _citations(self, retrieved: list[dict]) -> list[CitationOut]:
        return [
            CitationOut(
                filename=item["metadata"].get("filename", "Unknown PDF"),
                page_number=item["metadata"].get("page_number") or 0,
                chunk_preview=item["chunk_text"][:500],
                similarity_score=round(item["similarity_score"], 4),
                document_id=item["metadata"].get("document_id"),
                vector_id=item["vector_id"],
            )
            for item in retrieved
        ]

    def _web_sources(self, sources: list[dict]) -> list[CitationOut]:
        return [
            CitationOut(
                source_type="web",
                title=source.get("title"),
                url=source.get("url"),
                snippet=source.get("snippet"),
                chunk_preview=source.get("snippet", "")[:500],
            )
            for source in sources
        ]

    def _session_out(self, session: models.ChatSession) -> ChatSessionOut:
        messages = []
        for message in session.messages:
            citations = json.loads(message.citations or "[]") if message.citations else []
            messages.append(ChatMessageOut(
                id=message.id,
                role=message.role,
                content=message.content,
                citations=[CitationOut(**citation) for citation in citations],
                created_at=message.created_at,
            ))
        return ChatSessionOut(
            id=session.id,
            collection_id=session.collection_id,
            title=session.title,
            created_at=session.created_at,
            messages=messages,
        )
