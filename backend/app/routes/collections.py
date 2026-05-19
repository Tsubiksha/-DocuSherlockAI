from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import CollectionCreate, CollectionOut, CollectionUpdate
from app.security import get_current_user
from app.services.vector_store import VectorStore


router = APIRouter(prefix="/collections", tags=["collections"])


def collection_out(collection: models.Collection) -> CollectionOut:
    return CollectionOut(
        id=collection.id,
        name=collection.name,
        description=collection.description,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        document_count=len(collection.documents),
        chunk_count=sum(document.chunk_count for document in collection.documents),
    )


@router.post("", response_model=CollectionOut)
def create_collection(
    payload: CollectionCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    collection = models.Collection(user_id=user.id, name=payload.name, description=payload.description)
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection_out(collection)


@router.get("", response_model=list[CollectionOut])
def list_collections(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    collections = db.query(models.Collection).filter(models.Collection.user_id == user.id).order_by(models.Collection.created_at.desc()).all()
    return [collection_out(collection) for collection in collections]


@router.get("/{collection_id}", response_model=CollectionOut)
def get_collection(collection_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    collection = db.query(models.Collection).filter(
        models.Collection.id == collection_id,
        models.Collection.user_id == user.id,
    ).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")
    return collection_out(collection)


@router.patch("/{collection_id}", response_model=CollectionOut)
def update_collection(
    collection_id: int,
    payload: CollectionUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    collection = db.query(models.Collection).filter(
        models.Collection.id == collection_id,
        models.Collection.user_id == user.id,
    ).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")
    if payload.name is not None:
        collection.name = payload.name
    if payload.description is not None:
        collection.description = payload.description
    db.commit()
    db.refresh(collection)
    return collection_out(collection)


@router.delete("/{collection_id}")
def delete_collection(collection_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    collection = db.query(models.Collection).filter(
        models.Collection.id == collection_id,
        models.Collection.user_id == user.id,
    ).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")
    VectorStore().delete_collection_vectors(user.id, collection.id)
    db.delete(collection)
    db.commit()
    return {"message": "Collection deleted"}
