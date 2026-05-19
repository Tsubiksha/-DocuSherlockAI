import httpx

from app.config import get_settings


SYSTEM_PROMPT = """You are DocuSherlock AI, a cautious enterprise RAG assistant.
Answer only from the provided document context. If the uploaded PDFs do not contain enough information, respond with: The uploaded documents do not contain enough information to answer this question.
Do not invent citations, facts, page numbers, statistics, dates, or names."""


class OllamaConnectionError(RuntimeError):
    pass


class OllamaService:
    def __init__(self):
        self.settings = get_settings()
        self.base_url = self.settings.ollama_base_url.rstrip("/")

    def list_models(self) -> list[str]:
        try:
            response = httpx.get(f"{self.base_url}/api/tags", timeout=8)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise OllamaConnectionError("Ollama server is offline.") from exc

        payload = response.json()
        models = payload.get("models", [])
        names = []
        for model in models:
            name = model.get("name") or model.get("model")
            if name:
                names.append(name)
        return sorted(names)

    def generate(self, model: str | None, prompt: str, context: str = "") -> str:
        selected_model = model or self.settings.default_ollama_model
        full_prompt = f"""
Context:
{context or "No context was provided."}

Prompt:
{prompt}
"""
        try:
            response = httpx.post(
                f"{self.base_url}/api/generate",
                json={
                    "model": selected_model,
                    "prompt": full_prompt,
                    "stream": False,
                    "options": {"temperature": 0.1},
                },
                timeout=300,
            )
            response.raise_for_status()
        except httpx.TimeoutException as exc:
            raise OllamaConnectionError(
                f"Ollama timed out while running {selected_model}. Try again, or use phi3:mini for a faster CPU response."
            ) from exc
        except httpx.HTTPStatusError as exc:
            detail = exc.response.text[:300] if exc.response is not None else ""
            raise OllamaConnectionError(f"Ollama model request failed for {selected_model}. {detail}") from exc
        except httpx.HTTPError as exc:
            raise OllamaConnectionError("Ollama server is offline.") from exc
        return response.json().get("response", "").strip()

    def generate_answer(self, question: str, document_context: str, web_context: str = "", model: str | None = None) -> str:
        prompt = f"""
{SYSTEM_PROMPT}

Question:
{question}

Instruction:
Answer only from the provided document context. If the uploaded PDFs do not contain enough information, clearly mention that and optionally use web search context when present. Keep PDF evidence and web evidence conceptually separate.
"""
        context = f"""
PDF Document Context:
{document_context or "No strong document context was retrieved."}

Web Context:
{web_context or "No web context."}
"""
        return self.generate(model=model, prompt=prompt, context=context)
