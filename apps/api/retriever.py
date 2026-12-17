"""Hybrid Legal Retriever: ChromaDB (Semantic) + BM25 (Exact Legal Terms) + RRF + Threshold Refusal."""
import json
import re
from pathlib import Path
from typing import Any

import chromadb
from rank_bm25 import BM25Okapi

from config import settings
from local_embed import LocalMiniLMEmbeddingFunction


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _expand_legal_query(query: str) -> str:
    """Expand modern BNS/BNSS/BSA terms with legacy IPC/CrPC/IEA equivalents so pre-2024 SC rulings match."""
    q_low = query.lower()
    extras: list[str] = []
    if "106" in q_low or "bns" in q_low or "bharatiya nyaya" in q_low:
        extras.append("304A IPC criminal negligence")
    if "304a" in q_low:
        extras.append("Section 106 BNS Bharatiya Nyaya Sanhita")
    if "173" in q_low or "bnss" in q_low:
        extras.append("154 CrPC FIR")
    if "63" in q_low or "bsa" in q_low:
        extras.append("65B Indian Evidence Act")
    return f"{query} {' '.join(extras)}".strip()


class HybridRetriever:
    """Combines ChromaDB vector similarity with BM25 keyword search using Reciprocal Rank Fusion."""

    def __init__(self) -> None:
        self.chunks: list[dict[str, Any]] = []
        self.chunks_by_id: dict[str, dict[str, Any]] = {}
        self.bm25: BM25Okapi | None = None
        self.collection = None
        self.embed_provider = "local_minilm"
        self.embed_model = "all-MiniLM-L6-v2"
        self._load()

    def _load(self) -> None:
        if settings.PROCESSED_CHUNKS_PATH.exists():
            with open(settings.PROCESSED_CHUNKS_PATH, "r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        item = json.loads(line)
                        self.chunks.append(item)
                        self.chunks_by_id[item["chunk_id"]] = item

        if self.chunks:
            corpus_tokens = [
                _tokenize(f"{c['title']} {c['article_or_section']} {c['text']}") for c in self.chunks
            ]
            self.bm25 = BM25Okapi(corpus_tokens)

        meta_path = settings.CHROMA_DB_DIR / "index_meta.json"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            self.embed_provider = meta.get("embed_provider", "local_minilm")
            self.embed_model = meta.get("embed_model", "all-MiniLM-L6-v2")

        if settings.CHROMA_DB_DIR.exists():
            client = chromadb.PersistentClient(path=str(settings.CHROMA_DB_DIR))
            try:
                ef = None if self.embed_provider == "gemini" else LocalMiniLMEmbeddingFunction()
                self.collection = client.get_collection("nyaya_corpus", embedding_function=ef)
            except Exception:
                self.collection = None

    def _embed_query_gemini(self, query: str) -> list[float]:
        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        resp = client.models.embed_content(model=self.embed_model, contents=query)
        return list(resp.embeddings[0].values)

    def search(
        self,
        query: str,
        top_k: int = 8,
        domain_filter: str | None = None,
    ) -> tuple[list[dict[str, Any]], bool]:
        """Return (ranked_chunks, is_refused_out_of_scope)."""
        if not self.chunks or self.collection is None:
            return [], True

        expanded_query = _expand_legal_query(query)
        n_candidates = min(20, len(self.chunks))

        # 1. Vector search via ChromaDB
        if self.embed_provider == "gemini" and settings.GEMINI_API_KEY:
            q_emb = self._embed_query_gemini(expanded_query)
            vec_res = self.collection.query(query_embeddings=[q_emb], n_results=n_candidates)
        else:
            vec_res = self.collection.query(query_texts=[expanded_query], n_results=n_candidates)

        vec_ids = vec_res.get("ids", [[]])[0]
        vec_dists = vec_res.get("distances", [[]])[0]
        # Cosine distance -> similarity = 1 - distance
        vec_sims = {cid: max(0.0, 1.0 - float(d)) for cid, d in zip(vec_ids, vec_dists)}

        # 2. BM25 keyword search
        bm25_ranked_ids: list[str] = []
        bm25_scores_map: dict[str, float] = {}
        if self.bm25 is not None:
            q_tokens = _tokenize(expanded_query)
            scores = self.bm25.get_scores(q_tokens)
            indexed = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)[:n_candidates]
            for idx, sc in indexed:
                if sc > 0:
                    cid = self.chunks[idx]["chunk_id"]
                    bm25_ranked_ids.append(cid)
                    bm25_scores_map[cid] = float(sc)

        # 3. Check relevance threshold before fusion (prevents out-of-scope hallucinations)
        max_vec_sim = max(vec_sims.values(), default=0.0)
        max_bm25 = max(bm25_scores_map.values(), default=0.0)
        if max_vec_sim < settings.RELEVANCE_THRESHOLD and max_bm25 < 18.0:
            return [], True

        # 4. Reciprocal Rank Fusion (RRF)
        rrf_scores: dict[str, float] = {}
        k_rrf = 60.0
        for rank, cid in enumerate(vec_ids):
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + 1.0 / (k_rrf + rank + 1)
        for rank, cid in enumerate(bm25_ranked_ids):
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + 1.0 / (k_rrf + rank + 1)

        # Optional soft domain boost (never hard-excludes Constitution Articles)
        if domain_filter and domain_filter != "general":
            for cid in list(rrf_scores.keys()):
                ch = self.chunks_by_id.get(cid)
                if ch and (domain_filter in ch.get("domain_tags", []) or ch.get("doc_type") == "constitution"):
                    rrf_scores[cid] *= 1.2

        sorted_ids = sorted(rrf_scores.keys(), key=lambda c: rrf_scores[c], reverse=True)[:top_k]
        results: list[dict[str, Any]] = []
        for cid in sorted_ids:
            ch = dict(self.chunks_by_id[cid])
            ch["score"] = round(vec_sims.get(cid, 0.0), 4)
            ch["rrf_score"] = round(rrf_scores[cid], 4)
            results.append(ch)

        return results, False

    def browse(self, doc_type: str | None = None, search: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        """Browse Constitution Articles or Landmark Judgments for the Explorer UI."""
        items = self.chunks
        if doc_type:
            items = [c for c in items if c["doc_type"] == doc_type]
        if search:
            s_low = search.lower()
            items = [
                c
                for c in items
                if s_low in c["title"].lower()
                or s_low in c["article_or_section"].lower()
                or s_low in c["text"].lower()
            ]
        return items[:limit]
