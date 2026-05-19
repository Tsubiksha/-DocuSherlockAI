import re
import uuid
import logging

from app.config import get_settings

logger = logging.getLogger(__name__)


class TextChunker:
    def __init__(self, chunk_size: int | None = None, overlap: int | None = None):
        settings = get_settings()
        self.chunk_size = chunk_size or settings.chunk_size
        self.overlap = overlap or settings.chunk_overlap

    def chunk_pages(self, pages: list[dict], user_id: int, collection_id: int, document_id: int) -> list[dict]:
        chunks = []
        for page in pages:
            page_chunks = self._split_text(page["text"])
            for index, text in enumerate(page_chunks):
                chunks.append({
                    "vector_id": f"u{user_id}_c{collection_id}_d{document_id}_p{page['page_number']}_{index}_{uuid.uuid4().hex[:10]}",
                    "page_number": page["page_number"],
                    "chunk_index": index,
                    "chunk_text": text,
                })
        logger.info(
            "chunks_generated user_id=%s collection_id=%s document_id=%s pages=%s chunks=%s chunk_size=%s overlap=%s",
            user_id,
            collection_id,
            document_id,
            len(pages),
            len(chunks),
            self.chunk_size,
            self.overlap,
        )
        return chunks

    def _split_text(self, text: str) -> list[str]:
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            return []
        paragraphs = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
        units = paragraphs if len(paragraphs) > 1 else re.split(r"(?<=[.!?])\s+", text)
        chunks = []
        buffer = ""
        for unit in units:
            if len(unit) > self.chunk_size:
                if buffer:
                    chunks.append(buffer)
                    buffer = buffer[-self.overlap:]
                for sentence in re.split(r"(?<=[.!?])\s+", unit):
                    candidate = f"{buffer} {sentence}".strip()
                    if len(candidate) > self.chunk_size and buffer:
                        chunks.append(buffer)
                        buffer = f"{buffer[-self.overlap:]} {sentence}".strip()
                    else:
                        buffer = candidate
                continue
            candidate = f"{buffer}\n\n{unit}".strip() if buffer else unit
            if len(candidate) > self.chunk_size and buffer:
                chunks.append(buffer)
                buffer = f"{buffer[-self.overlap:]}\n\n{unit}".strip()
            else:
                buffer = candidate
        if buffer:
            chunks.append(buffer)
        return chunks
