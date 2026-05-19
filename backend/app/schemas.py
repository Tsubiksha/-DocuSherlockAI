from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    name: str | None = None
    username: str | None = None
    full_name: str | None = None
    email: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class UserProfileUpdate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr


class UserPasswordUpdate(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CollectionCreate(BaseModel):
    name: str = Field(..., min_length=2)
    description: str | None = None


class CollectionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2)
    description: str | None = None


class CollectionOut(BaseModel):
    id: int
    name: str
    description: str | None = None
    created_at: datetime
    updated_at: datetime
    document_count: int = 0
    chunk_count: int = 0

    model_config = {"from_attributes": True}


class DocumentOut(BaseModel):
    id: int
    collection_id: int
    title: str
    file_name: str
    file_path: str
    filename: str
    filepath: str
    total_pages: int
    status: str
    created_at: datetime
    uploaded_at: datetime
    total_chunks: int = 0

    model_config = {"from_attributes": True}


class DocumentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    collection_id: int | None = None


class UploadResponse(BaseModel):
    documents: list[DocumentOut]
    chunks_created: int
    message: str


class CitationOut(BaseModel):
    filename: str = ""
    page_number: int | None = None
    chunk_preview: str = ""
    similarity_score: float = 0.0
    document_id: int | None = None
    vector_id: str | None = None
    source_type: str = "document"
    title: str | None = None
    url: str | None = None
    snippet: str | None = None


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=2)
    collection_id: int | None = None
    document_ids: list[int] | None = None
    top_k: int = Field(default=5, ge=1, le=20)
    mode: str = "semantic"
    similarity_threshold: float | None = Field(default=None, ge=0, le=1)
    page_min: int | None = Field(default=None, ge=1)
    page_max: int | None = Field(default=None, ge=1)


class SearchResult(BaseModel):
    vector_id: str
    document_id: int
    collection_id: int
    filename: str
    page_number: int
    chunk_preview: str
    similarity_score: float
    metadata: dict[str, Any]


class ChatSessionCreate(BaseModel):
    collection_id: int | None = None
    title: str | None = None


class ChatSessionUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)


class ChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    citations: list[CitationOut] = []
    created_at: datetime


class ChatSessionOut(BaseModel):
    id: int
    collection_id: int | None = None
    title: str
    created_at: datetime
    messages: list[ChatMessageOut] = []


class ChatAskRequest(BaseModel):
    session_id: int | None = None
    collection_id: int | None = None
    document_ids: list[int] | None = None
    question: str = Field(..., min_length=2)
    model: str | None = None
    mode: str = "auto"


class ChatAskResponse(BaseModel):
    session: ChatSessionOut
    answer: str
    citations: list[CitationOut]
    web_sources: list[CitationOut] = []
    confidence_score: float
    mode: str = "auto"
    model: str | None = None
    retrieval_preview: list[CitationOut] = []


class OllamaGenerateRequest(BaseModel):
    model: str | None = None
    prompt: str = Field(..., min_length=1)
    context: str = ""


class OllamaGenerateResponse(BaseModel):
    model: str
    response: str
    done: bool = True


class DashboardStats(BaseModel):
    total_collections: int
    total_pdfs: int
    total_chunks: int
    total_chats: int
    active_model: str = "llama3.2:3b"
