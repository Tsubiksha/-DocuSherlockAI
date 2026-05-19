from pathlib import Path
import logging

import fitz

logger = logging.getLogger(__name__)


class PDFLoader:
    def load(self, path: Path) -> list[dict]:
        pages = []
        with fitz.open(path) as document:
            for index, page in enumerate(document, start=1):
                pages.append({
                    "page_number": index,
                    "text": page.get_text("text").strip(),
                })
        logger.info("pdf_extracted path=%s pages=%s non_empty_pages=%s", path, len(pages), sum(1 for page in pages if page["text"]))
        return pages
