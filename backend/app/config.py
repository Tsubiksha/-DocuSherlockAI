from functools import lru_cache
import logging
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent
BACKEND_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    app_name: str = "DocuSherlock AI"
    default_ollama_model: str = "llama3.2:3b"
    ollama_base_url: str = "http://localhost:11434"
    primary_chat_model: str = "llama3.2:3b"
    fallback_chat_model: str = "phi3:mini"
    coding_chat_model: str = "qwen2.5-coder:3b"
    jwt_secret_key: str = "change-this-secret-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    embedding_model: str = "nomic-embed-text"
    web_search_provider: str = "tavily"
    tavily_api_key: str = ""
    brave_search_api_key: str = ""
    max_upload_mb: int = 25
    chroma_collection: str = "docusherlock_nomic_cosine_documents"
    database_url: str = "sqlite:///./docusherlock.db"
    retrieval_top_k: int = 5
    low_confidence_threshold: float = 0.55
    web_search_enabled: bool = True
    chunk_size: int = 900
    chunk_overlap: int = 150
    chroma_telemetry_enabled: bool = False
    anonymized_telemetry: bool = False
    upload_dir: Path = BASE_DIR / "uploads"
    vector_db_dir: Path = BASE_DIR / "vector_db"

    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    settings.vector_db_dir.mkdir(parents=True, exist_ok=True)
    return settings


def configure_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    for logger_name in (
        "chromadb.telemetry",
        "chromadb.telemetry.product",
        "chromadb.telemetry.product.posthog",
    ):
        telemetry_logger = logging.getLogger(logger_name)
        telemetry_logger.setLevel(logging.CRITICAL)
        telemetry_logger.disabled = True
