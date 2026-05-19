import logging

import httpx

from app.config import get_settings


logger = logging.getLogger(__name__)


class WebSearchService:
    def __init__(self):
        self.settings = get_settings()

    def search(self, query: str, max_results: int = 5) -> list[dict]:
        if not self.settings.web_search_enabled:
            return []
        provider = (self.settings.web_search_provider or "tavily").lower()
        providers = [provider]
        if provider == "tavily":
            providers.append("brave")
        elif provider == "brave":
            providers.append("tavily")
        else:
            providers = ["tavily", "brave"]
        for candidate in providers:
            try:
                if candidate == "tavily" and self.settings.tavily_api_key:
                    return self._tavily(query, max_results)
                if candidate == "brave" and self.settings.brave_search_api_key:
                    return self._brave(query, max_results)
            except httpx.HTTPError as exc:
                logger.warning(
                    "web_search_failed provider=%s error=%s query=%r",
                    candidate,
                    exc.__class__.__name__,
                    query[:120],
                )
        return []

    def _tavily(self, query: str, max_results: int) -> list[dict]:
        response = httpx.post(
            "https://api.tavily.com/search",
            headers={
                "Authorization": f"Bearer {self.settings.tavily_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "query": query,
                "max_results": max_results,
                "search_depth": "basic",
                "include_answer": False,
                "include_raw_content": False,
            },
            timeout=20,
        )
        response.raise_for_status()
        return [
            {
                "title": item.get("title", "Web Source"),
                "url": item.get("url"),
                "snippet": item.get("content") or item.get("snippet") or "",
            }
            for item in response.json().get("results", [])
        ]

    def _brave(self, query: str, max_results: int) -> list[dict]:
        response = httpx.get(
            "https://api.search.brave.com/res/v1/web/search",
            params={"q": query, "count": max_results},
            headers={"X-Subscription-Token": self.settings.brave_search_api_key},
            timeout=20,
        )
        response.raise_for_status()
        return [
            {"title": item.get("title", "Web Source"), "url": item.get("url"), "snippet": item.get("description", "")}
            for item in response.json().get("web", {}).get("results", [])
        ]

    def format_context(self, sources: list[dict]) -> str:
        return "\n\n".join(
            f"Title: {source.get('title', 'Web Source')}\n"
            f"URL: {source.get('url') or ''}\n"
            f"Snippet: {source.get('snippet') or ''}"
            for source in sources
        )
