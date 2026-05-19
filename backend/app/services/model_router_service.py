import re

from app.config import get_settings


ALLOWED_MODELS = {"llama3.2:3b", "phi3:mini", "qwen2.5-coder:3b"}


class ModelRouterService:
    def __init__(self):
        self.settings = get_settings()

    def classify_mode(self, question: str, requested_mode: str = "auto") -> str:
        if requested_mode and requested_mode != "auto":
            return requested_mode
        text = question.lower()
        current = bool(re.search(r"\b(latest|current|today|recent|news|trend|2026|now)\b", text))
        coding = bool(re.search(r"\b(api|code|debug|python|javascript|fastapi|react|sql|error|function)\b", text))
        doc_ref = bool(re.search(r"\b(document|pdf|paper|uploaded|collection|source|according to)\b", text))
        if coding:
            return "coding"
        if current and doc_ref:
            return "hybrid"
        if current:
            return "web_search"
        if doc_ref:
            return "local_documents"
        return "all_documents"

    def select_model(self, mode: str, requested_model: str | None = None) -> str:
        if requested_model in ALLOWED_MODELS:
            return requested_model
        if mode == "coding":
            return self.settings.coding_chat_model
        return self.settings.primary_chat_model

    def fallback_model(self) -> str:
        return self.settings.fallback_chat_model
