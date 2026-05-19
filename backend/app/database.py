import shutil
from datetime import datetime
from pathlib import Path

from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings


settings = get_settings()
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from app import models  # noqa: F401

    _backup_incompatible_sqlite()
    Base.metadata.create_all(bind=engine)


def _backup_incompatible_sqlite() -> None:
    if not settings.database_url.startswith("sqlite"):
        return
    db_path = Path(settings.database_url.replace("sqlite:///", ""))
    if not db_path.is_absolute():
        db_path = Path.cwd() / db_path
    if not db_path.exists():
        return
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    incompatible = "users" not in tables
    if not incompatible and "documents" in tables:
        document_columns = {column["name"] for column in inspector.get_columns("documents")}
        incompatible = not {"title", "file_name", "file_path", "chunk_count", "created_at"}.issubset(document_columns)
    if not incompatible and "collections" in tables:
        collection_columns = {column["name"] for column in inspector.get_columns("collections")}
        incompatible = "updated_at" not in collection_columns
    if incompatible:
        stamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        backup = db_path.with_name(f"{db_path.stem}.backup-{stamp}{db_path.suffix}")
        engine.dispose()
        shutil.copy2(db_path, backup)
        db_path.unlink()
