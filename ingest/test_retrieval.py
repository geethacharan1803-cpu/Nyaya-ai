"""Step 3 Verification: Test hybrid retrieval quality on 15 sample legal questions."""
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from retriever import HybridRetriever  # noqa: E402

SAMPLE_QUESTIONS = [
    ("Right to emergency medical treatment under Article 21", "Article 21"),
    ("Defective smartphone bought online seller refuses refund", "Consumer Protection Act"),
    ("Criminal negligence doctor arrest guidelines Section 106 BNS", "Jacob Mathew"),
    ("Informed consent required before surgery", "Samira Kohli"),
    ("Whether medical board opinion is mandatory in consumer medical negligence", "Kishan Rao"),
    ("Hospital vicarious liability for nurse administering wrong injection", "Spring Meadows"),
    ("Limitation period for filing consumer complaint", "Section 69"),
    ("District Consumer Commission pecuniary jurisdiction limit", "Section 34"),
    ("E-commerce grievance officer response timeline", "E-Commerce"),
    ("Good faith medical consent exception under BNS", "Sections 26 to 30"),
    ("Are free government hospitals covered under Consumer Protection Act", "Shantha"),
    ("Bolam test reasonable standard of care medical negligence", "Kusum Sharma"),
    ("Writ petition remedy in Supreme Court for fundamental rights", "Article 32"),
    ("Directive principle public health duty of the State", "Article 47"),
    ("Agricultural land encroachment UP Revenue Code partition suit", "OUT_OF_SCOPE"),
]


def main() -> None:
    retriever = HybridRetriever()
    hits = 0
    for q, expected in SAMPLE_QUESTIONS:
        results, refused = retriever.search(q, top_k=5)
        top_titles = [f"{r['title']} ({r['article_or_section']}) [score={r['score']:.3f}]" for r in results[:3]]
        if expected == "OUT_OF_SCOPE":
            passed = refused or (len(results) == 0)
        else:
            joined = " ".join(f"{r['title']} {r['article_or_section']} {r['text']}" for r in results[:5]).lower()
            passed = expected.lower() in joined
        hits += int(passed)
        status = "PASS" if passed else "MISS"
        print(f"[{status}] Q: {q}")
        print(f"       Top 3: {top_titles if top_titles else 'REFUSED (below threshold)'}")
    print(f"\nRetrieval Quality Score: {hits}/{len(SAMPLE_QUESTIONS)} passed.")


if __name__ == "__main__":
    main()
