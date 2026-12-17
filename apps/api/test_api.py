"""Unit and integration tests for NYAYA AI API, router, retriever, and citation verifier."""
import sys
from pathlib import Path
from unittest.mock import MagicMock

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
from main import app
from router import MultiModelRouter
from verifier import verify_report_draft


def test_health_and_corpus_browse():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "ok"
        assert data["corpus_ready"] is True
        assert data["corpus_chunks"] >= 480

        browse = client.get("/api/corpus/browse?doc_type=constitution&search=life")
        assert browse.status_code == 200
        items = browse.json()["items"]
        assert any("Article 21" in i["article_or_section"] for i in items)


def test_router_mode_selection():
    rtr = MultiModelRouter()
    assert rtr.pick_analysis_route("Citizen", "low")[0] == "citizen_low_medium"
    assert rtr.pick_analysis_route("Advocate", "medium")[0] == "advocate_balanced"
    assert rtr.pick_analysis_route("Law Student/Researcher", "high")[0] == "student_research_deep"


def test_verifier_strips_hallucinated_citations():
    fake_chunks = [
        {
            "chunk_id": "REAL_CHUNK_1",
            "title": "Consumer Protection Act, 2019",
            "article_or_section": "Section 69 - Limitation Period",
            "year": 2019,
            "court": "Parliament of India",
            "status_note": "In force",
            "page": 30,
            "text": "Complaint must be filed within two years from cause of action.",
        }
    ]
    draft = {
        "relevant_provisions": [
            {"provision": "Section 69", "law_name": "CPA 2019", "explanation": "2 year limit", "chunk_id": "REAL_CHUNK_1"},
            {"provision": "Section 999", "law_name": "Fake Act", "explanation": "Invented", "chunk_id": "FAKE_ID"},
        ],
        "precedents": [
            {"case_name": "Fake v. Case", "year": 2024, "court": "SC", "principle": "Invented", "chunk_id": "NO_SUCH_ID"}
        ],
        "filing_roadmap": [],
    }
    mock_router = MagicMock()
    mock_router.call_json.side_effect = RuntimeError("Skip LLM cross-check in unit test")

    verified_draft, citations, summary = verify_report_draft(
        draft=draft,
        retrieved_chunks=fake_chunks,
        router=mock_router,
        request_id="test-req",
        query_text="limitation period",
        analysis_model_id="gemini-2.5-flash",
    )
    assert len(verified_draft["relevant_provisions"]) == 1
    assert verified_draft["relevant_provisions"][0]["chunk_id"] == "REAL_CHUNK_1"
    assert len(verified_draft["precedents"]) == 0
    assert summary.verified_count == 1
    assert summary.removed_unverified_count == 2
    assert citations[0].verified is True
