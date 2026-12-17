"""Step 3: Idempotent Ingestion Pipeline for NYAYA AI.

Reads:
- Constitution of India JSON (data/raw/acts/constitution_of_india.json)
- Curated Statutes & Mapping JSONs (data/raw/acts/*.json)
- Curated Judgment JSONs (data/raw/judgments/*.json)
- Any user-provided PDFs in data/raw/acts/ and data/raw/judgments/

Outputs:
- data/processed/chunks.jsonl (clean text + rich metadata)
- chroma_db/ (persistent ChromaDB collection 'nyaya_corpus')
"""
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

import chromadb
import pymupdf
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "apps" / "api"))
from local_embed import LocalMiniLMEmbeddingFunction  # noqa: E402

RAW_ACTS_DIR = ROOT_DIR / "data" / "raw" / "acts"
RAW_JUDGMENTS_DIR = ROOT_DIR / "data" / "raw" / "judgments"
PROCESSED_PATH = ROOT_DIR / "data" / "processed" / "chunks.jsonl"
CHROMA_DIR = ROOT_DIR / "chroma_db"
INDEX_META_PATH = CHROMA_DIR / "index_meta.json"


def clean_text(text: str) -> str:
    text = re.sub(r"\r\n?", "\n", text)
    text = re.sub(r"(?im)^\s*page\s+\d+(\s+of\s+\d+)?\s*$", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text.strip()


def infer_domain_tags(title: str, text: str, doc_type: str) -> list[str]:
    combined = f"{title} {text}".lower()
    tags: set[str] = set()
    if doc_type == "constitution" or "article" in combined or "constitution" in combined:
        tags.add("constitutional")
    if any(k in combined for k in ["medical", "hospital", "doctor", "patient", "negligence", "health", "surgery"]):
        tags.add("medical")
    if any(k in combined for k in ["consumer", "defect", "deficiency", "e-commerce", "refund", "commission"]):
        tags.add("consumer")
    if any(k in combined for k in ["criminal", "304a", "106", "bns", "bnss", "fir", "arrest", "prosecution"]):
        tags.add("criminal")
    if any(k in combined for k in ["jurisdiction", "limitation", "procedure", "file", "complaint", "forum"]):
        tags.add("procedure")
    return sorted(tags) or ["general"]


def parse_constitution_json(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    chunks: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(data):
        art_num = str(item.get("article") or item.get("Article") or idx + 1).strip()
        art_title = str(item.get("title") or item.get("Title") or "").strip()
        art_desc = str(item.get("description") or item.get("Description") or item.get("text") or "").strip()
        if not art_desc:
            continue
        full_text = clean_text(f"Article {art_num} — {art_title}\n{art_desc}")
        base_id = f"COI_ART_{re.sub(r'[^A-Za-z0-9]+', '_', art_num).strip('_')}"
        chunk_id = base_id if base_id not in seen_ids else f"{base_id}_{idx}"
        seen_ids.add(chunk_id)
        chunks.append(
            {
                "chunk_id": chunk_id,
                "doc_type": "constitution",
                "title": "Constitution of India",
                "article_or_section": f"Article {art_num}" + (f" ({art_title})" if art_title else ""),
                "year": 1950,
                "court": "Constituent Assembly / Parliament of India",
                "jurisdiction": "India",
                "status_note": "Supreme Law of India",
                "domain_tags": infer_domain_tags(art_title, full_text, "constitution"),
                "page": idx + 1,
                "source_file": path.name,
                "text": full_text,
            }
        )
    return chunks


def parse_curated_json(path: Path) -> list[dict[str, Any]]:
    items = json.loads(path.read_text(encoding="utf-8"))
    chunks: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        text = clean_text(item.get("text", ""))
        if not text:
            continue
        title = item.get("title", path.stem)
        sec = item.get("article_or_section", f"Item {idx + 1}")
        slug = re.sub(r"[^A-Za-z0-9]+", "_", f"{title[:24]}_{sec[:24]}").strip("_").upper()
        chunks.append(
            {
                "chunk_id": f"{slug}_{idx+1}",
                "doc_type": item.get("doc_type", "statute"),
                "title": title,
                "article_or_section": sec,
                "year": int(item.get("year", 2023)),
                "court": item.get("court", "Official Source"),
                "jurisdiction": item.get("jurisdiction", "India"),
                "status_note": item.get("status_note", "In force"),
                "domain_tags": item.get("domain_tags") or infer_domain_tags(title, text, item.get("doc_type", "statute")),
                "page": int(item.get("page", 1)),
                "source_file": path.name,
                "text": text,
            }
        )
    return chunks


def chunk_words(words: list[str], chunk_size: int = 550, overlap: int = 80) -> list[str]:
    if not words:
        return []
    out: list[str] = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        out.append(" ".join(words[start:end]))
        if end == len(words):
            break
        start = max(0, end - overlap)
    return out


def parse_pdf_file(path: Path, doc_type: str) -> tuple[list[dict[str, Any]], list[int]]:
    doc = pymupdf.open(path)
    scanned_pages: list[int] = []
    chunks: list[dict[str, Any]] = []
    title = path.stem.replace("_", " ")

    for page_idx, page in enumerate(doc):
        raw_text = page.get_text("text") or ""
        cleaned = clean_text(raw_text)
        if len(cleaned) < 40:
            scanned_pages.append(page_idx + 1)
            continue
        words = cleaned.split()
        sub_chunks = chunk_words(words, chunk_size=550, overlap=80)
        for sub_i, chunk_text in enumerate(sub_chunks):
            slug = re.sub(r"[^A-Za-z0-9]+", "_", path.stem[:24]).strip("_").upper()
            chunks.append(
                {
                    "chunk_id": f"PDF_{slug}_P{page_idx+1}_{sub_i+1}",
                    "doc_type": doc_type,
                    "title": title,
                    "article_or_section": f"Page {page_idx + 1}",
                    "year": 2024,
                    "court": "Official PDF",
                    "jurisdiction": "India",
                    "status_note": "Verify currency from source",
                    "domain_tags": infer_domain_tags(title, chunk_text, doc_type),
                    "page": page_idx + 1,
                    "source_file": path.name,
                    "text": chunk_text,
                }
            )
    doc.close()
    return chunks, scanned_pages


def get_gemini_embeddings(texts: list[str], api_key: str, model: str) -> list[list[float]]:
    from google import genai

    client = genai.Client(api_key=api_key)
    resp = client.models.embed_content(model=model, contents=texts)
    return [list(e.values) for e in resp.embeddings]


def run_ingestion() -> None:
    all_chunks: list[dict[str, Any]] = []
    doc_counts: dict[str, int] = {}

    for folder, default_type in [(RAW_ACTS_DIR, "statute"), (RAW_JUDGMENTS_DIR, "judgment")]:
        if not folder.exists():
            continue
        for file_path in sorted(folder.iterdir()):
            if file_path.name == "constitution_of_india.json":
                chunks = parse_constitution_json(file_path)
            elif file_path.suffix.lower() == ".json":
                chunks = parse_curated_json(file_path)
            elif file_path.suffix.lower() == ".pdf":
                chunks, scanned = parse_pdf_file(file_path, default_type)
                if scanned:
                    print(f"[WARN] Scanned/empty pages in {file_path.name}: {scanned}")
            else:
                continue

            all_chunks.extend(chunks)
            doc_counts[file_path.name] = len(chunks)

    if not all_chunks:
        print("[ERROR] No documents found in data/raw/. Run ingest/fetch_corpus.py first.")
        sys.exit(1)

    PROCESSED_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(PROCESSED_PATH, "w", encoding="utf-8") as f:
        for ch in all_chunks:
            f.write(json.dumps(ch, ensure_ascii=False) + "\n")

    print("\n=== Chunk Counts Per Source File ===")
    for fname, cnt in doc_counts.items():
        print(f"  - {fname}: {cnt} chunks")
    print(f"Total chunks saved to {PROCESSED_PATH}: {len(all_chunks)}\n")

    # Build persistent ChromaDB collection idempotently
    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    try:
        client.delete_collection("nyaya_corpus")
    except Exception:
        pass

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    use_gemini = os.getenv("USE_GEMINI_EMBEDDINGS", "false").lower() == "true" and bool(
        gemini_key and gemini_key != "your_gemini_api_key_here"
    )
    embed_provider = "gemini" if use_gemini else "local_minilm"
    embed_model = os.getenv("EMBED_MODEL", "gemini-embedding-001") if use_gemini else "all-MiniLM-L6-v2"

    ef = None if use_gemini else LocalMiniLMEmbeddingFunction()
    collection = client.get_or_create_collection(
        name="nyaya_corpus",
        embedding_function=ef,
        metadata={"hnsw:space": "cosine", "embed_provider": embed_provider},
    )

    batch_size = 50
    for i in range(0, len(all_chunks), batch_size):
        batch = all_chunks[i : i + batch_size]
        ids = [c["chunk_id"] for c in batch]
        docs = [c["text"] for c in batch]
        metas = [
            {
                "doc_type": c["doc_type"],
                "title": c["title"],
                "article_or_section": c["article_or_section"],
                "year": int(c["year"]),
                "court": c["court"],
                "jurisdiction": c["jurisdiction"],
                "status_note": c["status_note"],
                "domain_tags": ",".join(c["domain_tags"]),
                "page": int(c["page"]),
                "source_file": c["source_file"],
            }
            for c in batch
        ]
        if use_gemini:
            embs = get_gemini_embeddings(docs, gemini_key, embed_model)
            collection.upsert(ids=ids, documents=docs, metadatas=metas, embeddings=embs)
        else:
            collection.upsert(ids=ids, documents=docs, metadatas=metas)

    INDEX_META_PATH.write_text(
        json.dumps({"embed_provider": embed_provider, "embed_model": embed_model, "total_chunks": len(all_chunks)}, indent=2),
        encoding="utf-8",
    )
    print(f"[OK] Indexed {len(all_chunks)} chunks into ChromaDB ({CHROMA_DIR}) using {embed_provider} ({embed_model}).")


if __name__ == "__main__":
    run_ingestion()
