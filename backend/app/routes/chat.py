import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import ChatAskRequest, ChatAskResponse, ChatMessageOut, ChatSessionCreate, ChatSessionOut, ChatSessionUpdate, CitationOut
from app.security import get_current_user
from app.services.ollama_service import OllamaConnectionError
from app.services.rag_pipeline import RAGPipeline


router = APIRouter(prefix="/chat", tags=["chat"])


def session_out(session: models.ChatSession) -> ChatSessionOut:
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


@router.post("/sessions", response_model=ChatSessionOut)
def create_session(
    payload: ChatSessionCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if payload.collection_id:
        collection = db.query(models.Collection).filter(
            models.Collection.id == payload.collection_id,
            models.Collection.user_id == user.id,
        ).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
    session = models.ChatSession(
        user_id=user.id,
        collection_id=payload.collection_id,
        title=payload.title or "New Chat",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session_out(session)


@router.get("/sessions", response_model=list[ChatSessionOut])
def list_sessions(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    sessions = db.query(models.ChatSession).filter(models.ChatSession.user_id == user.id).order_by(models.ChatSession.created_at.desc()).all()
    return [session_out(session) for session in sessions]


@router.get("/sessions/{session_id}", response_model=ChatSessionOut)
def get_session(session_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    session = db.query(models.ChatSession).filter(models.ChatSession.id == session_id, models.ChatSession.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    return session_out(session)


@router.patch("/sessions/{session_id}", response_model=ChatSessionOut)
def update_session(
    session_id: int,
    payload: ChatSessionUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = db.query(models.ChatSession).filter(models.ChatSession.id == session_id, models.ChatSession.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    session.title = payload.title.strip()
    db.commit()
    db.refresh(session)
    return session_out(session)


@router.delete("/sessions/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    session = db.query(models.ChatSession).filter(models.ChatSession.id == session_id, models.ChatSession.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    db.delete(session)
    db.commit()
    return {"message": "Chat session deleted"}


@router.post("/ask", response_model=ChatAskResponse)
def ask(request: ChatAskRequest, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    if request.collection_id:
        collection = db.query(models.Collection).filter(
            models.Collection.id == request.collection_id,
            models.Collection.user_id == user.id,
        ).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
    try:
        return RAGPipeline().answer(
            db=db,
            user=user,
            question=request.question,
            session_id=request.session_id,
            collection_id=request.collection_id,
            document_ids=request.document_ids,
            model=request.model,
            mode=request.mode,
        )
    except OllamaConnectionError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
