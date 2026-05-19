from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import DashboardStats
from app.security import get_current_user


router = APIRouter(tags=["stats"])


@router.get("/stats", response_model=DashboardStats)
def stats(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return DashboardStats(
        total_collections=db.query(models.Collection).filter(models.Collection.user_id == user.id).count(),
        total_pdfs=db.query(models.Document).filter(models.Document.user_id == user.id).count(),
        total_chunks=db.query(func.count(models.Chunk.id)).filter(models.Chunk.user_id == user.id).scalar() or 0,
        total_chats=db.query(models.ChatSession).filter(models.ChatSession.user_id == user.id).count(),
        active_model="llama3.2:3b",
    )
