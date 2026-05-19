import httpx
import math
import logging

from app.config import get_settings
from app.services.ollama_service import OllamaConnectionError

logger = logging.getLogger(__name__)


class EmbeddingService:
    def __init__(self):
        self.settings = get_settings()
        self.base_url = self.settings.ollama_base_url.rstrip("/")
        self.model = self.settings.embedding_model

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        logger.info("embeddings_start model=%s count=%s", self.model, len(texts))
        embeddings = [self._embed(text) for text in texts]
        logger.info("embeddings_done model=%s count=%s dimension=%s", self.model, len(embeddings), len(embeddings[0]) if embeddings else 0)
        return embeddings

    def embed_query(self, query: str) -> list[float]:
        return self._embed(query)

    def _embed(self, text: str) -> list[float]:
        try:
            response = httpx.post(
                f"{self.base_url}/api/embeddings",
                json={"model": self.model, "prompt": text},
                timeout=120,
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise OllamaConnectionError(
                "Ollama embeddings are offline. Run `ollama pull nomic-embed-text` and start Ollama."
            ) from exc
        embedding = response.json().get("embedding")
        if not embedding:
            raise OllamaConnectionError("Ollama did not return an embedding.")
        norm = math.sqrt(sum(value * value for value in embedding)) or 1.0
        return [value / norm for value in embedding]
