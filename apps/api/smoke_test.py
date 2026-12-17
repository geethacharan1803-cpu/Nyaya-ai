"""Step 1 smoke test: checks FastAPI /api/health and verifies configured LLM/embedding keys."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
from main import app
from config import settings


def run_smoke_test() -> None:
    with TestClient(app) as client:
        resp = client.get("/api/health")
        assert resp.status_code == 200, f"Health endpoint failed: {resp.status_code}"
        data = resp.json()
        print("[OK] /api/health:", data)

    if settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your_gemini_api_key_here":
        from google import genai

        gclient = genai.Client(api_key=settings.GEMINI_API_KEY)
        reply = gclient.models.generate_content(
            model=settings.GEMINI_FLASH_MODEL,
            contents="Reply with exactly: GEMINI_OK",
        )
        print("[OK] Gemini chat:", reply.text.strip())
        emb = gclient.models.embed_content(
            model=settings.EMBED_MODEL,
            contents="Article 21 Right to Life",
        )
        vec_len = len(emb.embeddings[0].values)
        print(f"[OK] Gemini embedding ({settings.EMBED_MODEL}) vector length: {vec_len}")
    else:
        print("[INFO] GEMINI_API_KEY not yet set in .env — skipping live Gemini API check.")


if __name__ == "__main__":
    run_smoke_test()
