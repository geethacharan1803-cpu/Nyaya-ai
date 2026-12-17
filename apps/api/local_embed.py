"""Local ONNX MiniLM-L6-v2 embedding function compatible with tokenizers>=1.0.0 on Python 3.14+."""
from pathlib import Path
import numpy as np
import onnxruntime as ort
import tokenizers
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings


class LocalMiniLMEmbeddingFunction(EmbeddingFunction[Documents]):
    """Runs all-MiniLM-L6-v2 locally via onnxruntime with zero external API calls."""

    def __init__(self) -> None:
        onnx_dir = Path.home() / ".cache" / "chroma" / "onnx_models" / "all-MiniLM-L6-v2" / "onnx"
        if not (onnx_dir / "model.onnx").exists():
            # Trigger ChromaDB's one-time model download helper if not cached yet
            from chromadb.utils.embedding_functions.onnx_mini_lm_l6_v2 import ONNXMiniLM_L6_V2
            ONNXMiniLM_L6_V2()._download_model_if_not_exists()

        self.tokenizer = tokenizers.Tokenizer.from_file(str(onnx_dir / "tokenizer.json")).compile()
        self.session = ort.InferenceSession(str(onnx_dir / "model.onnx"), providers=["CPUExecutionProvider"])

    def __call__(self, input: Documents) -> Embeddings:
        if not input:
            return []
        encoded = [self.tokenizer.encode(d) for d in input]
        max_len = min(256, max(len(e.ids) for e in encoded))
        input_ids = np.zeros((len(encoded), max_len), dtype=np.int64)
        attention_mask = np.zeros((len(encoded), max_len), dtype=np.int64)
        for i, e in enumerate(encoded):
            n = min(len(e.ids), max_len)
            input_ids[i, :n] = e.ids[:n]
            attention_mask[i, :n] = e.attention_mask[:n]
        token_type_ids = np.zeros_like(input_ids, dtype=np.int64)

        outputs = self.session.run(
            None,
            {
                "input_ids": input_ids,
                "attention_mask": attention_mask,
                "token_type_ids": token_type_ids,
            },
        )[0]

        # Mean pooling with attention mask + L2 normalization
        mask_expanded = np.expand_dims(attention_mask, axis=-1).astype(np.float32)
        summed = np.sum(outputs * mask_expanded, axis=1)
        counts = np.clip(np.sum(mask_expanded, axis=1), a_min=1e-9, a_max=None)
        embeddings = summed / counts
        norms = np.clip(np.linalg.norm(embeddings, axis=1, keepdims=True), a_min=1e-9, a_max=None)
        normalized = embeddings / norms
        return normalized.tolist()
