"""Live Indian Legal Search via Tavily (Indian Kanoon, India Code, SCI, e-Daakhil)."""
import logging
import os
from urllib.parse import urlparse

from config import settings  # noqa: F401 (ensures .env is loaded)

logger = logging.getLogger("nyaya.tavily")

INDIAN_LEGAL_DOMAINS = [
    "indiankanoon.org",
    "indiacode.nic.in",
    "sci.gov.in",
    "edaakhil.nic.in",
]


def search_indian_law(query: str) -> list[dict[str, str]]:
    """Search official Indian legal domains via Tavily. Returns [] gracefully if key missing or on error."""
    api_key = os.getenv("TAVILY_API_KEY", "").strip()
    if not api_key or api_key == "your_tavily_api_key_here":
        return []

    try:
        from tavily import TavilyClient

        client = TavilyClient(api_key=api_key)
        resp = client.search(
            query=query[:380],
            search_depth="basic",
            max_results=4,
            include_domains=INDIAN_LEGAL_DOMAINS,
        )
        results: list[dict[str, str]] = []
        for item in resp.get("results", []) or []:
            url = str(item.get("url", "")).strip()
            title = str(item.get("title", "")).strip() or "Indian Legal Source"
            snippet = str(item.get("content", "")).strip()
            if not url or not snippet:
                continue
            domain = urlparse(url).netloc.replace("www.", "")
            results.append(
                {
                    "title": title,
                    "url": url,
                    "snippet": snippet[:600],
                    "domain": domain,
                }
            )
        return results
    except Exception as exc:
        logger.warning("Tavily live search skipped due to error: %s", exc)
        return []
