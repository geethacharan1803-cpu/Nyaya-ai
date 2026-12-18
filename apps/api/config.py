"""Configuration loader for NYAYA AI backend."""
from pathlib import Path
import os
from dotenv import load_dotenv
import yaml

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")


def _resolve_path(env_key: str, default_rel: str) -> Path:
    raw = os.getenv(env_key, default_rel)
    p = Path(raw)
    return p if p.is_absolute() else (ROOT_DIR / p).resolve()


def _clean_env(key: str, default: str = "") -> str:
    return os.getenv(key, default).strip().strip('"').strip("'")


class Settings:
    GEMINI_API_KEY: str = _clean_env("GEMINI_API_KEY")
    GEMINI_FLASH_MODEL: str = _clean_env("GEMINI_FLASH_MODEL", "gemini-3.8-flash")
    GEMINI_PRO_MODEL: str = _clean_env("GEMINI_PRO_MODEL", "gemini-2.5-pro")
    EMBED_MODEL: str = _clean_env("EMBED_MODEL", "gemini-embedding-001")

    GROQ_API_KEY: str = _clean_env("GROQ_API_KEY")
    GROQ_FAST_MODEL: str = _clean_env("GROQ_FAST_MODEL", "openai/gpt-oss-20b")
    GROQ_QWEN_MODEL: str = _clean_env("GROQ_QWEN_MODEL", "qwen/qwen3.8-27b")

    OPENROUTER_API_KEY: str = _clean_env("OPENROUTER_API_KEY")
    OPENROUTER_QWEN_MODEL: str = _clean_env("OPENROUTER_QWEN_MODEL", "qwen/qwen3-32b:free")

    SARVAM_API_KEY: str = _clean_env("SARVAM_API_KEY")
    TAVILY_API_KEY: str = _clean_env("TAVILY_API_KEY")

    CHROMA_DB_DIR: Path = _resolve_path("CHROMA_DB_DIR", "./chroma_db")
    SQLITE_DB_PATH: Path = _resolve_path("SQLITE_DB_PATH", "./data/nyaya.db")
    PROCESSED_CHUNKS_PATH: Path = _resolve_path("PROCESSED_CHUNKS_PATH", "./data/processed/chunks.jsonl")
    RAW_DATA_DIR: Path = ROOT_DIR / "data" / "raw"

    ALLOWED_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv("ALLOWED_ORIGINS", os.getenv("CORS_ORIGINS", "*")).split(",")
        if origin.strip()
    ] or ["*"]
    DAILY_REQUEST_CAP: int = int(os.getenv("DAILY_REQUEST_CAP", "200"))
    MAX_QUERY_LENGTH: int = int(os.getenv("MAX_QUERY_LENGTH", "4000"))
    RELEVANCE_THRESHOLD: float = float(os.getenv("RELEVANCE_THRESHOLD", "0.50"))


settings = Settings()


def load_models_config() -> dict:
    models_file = ROOT_DIR / "models.yaml"
    if not models_file.exists():
        return {"routes": {}}
    with open(models_file, "r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {"routes": {}}
