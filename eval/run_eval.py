"""Golden Set Evaluation Script for NYAYA AI.

Evaluates Retrieval Hit Rate and Out-of-Scope Refusal Correctness across
eval/golden_set.json. When LLM API keys are configured in .env, pass `--e2e`
to also measure end-to-end Citation Verification Pass Rate and Latency.
"""
import argparse
import json
import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from retriever import HybridRetriever  # noqa: E402
from router import MultiModelRouter  # noqa: E402
from pipeline import run_legal_pipeline  # noqa: E402
from schemas import ReportRequest  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--e2e", action="store_true", help="Run full LLM pipeline evaluation (requires API key)")
    args = parser.parse_args()

    golden_path = ROOT_DIR / "eval" / "golden_set.json"
    cases = json.loads(golden_path.read_text(encoding="utf-8"))
    retriever = HybridRetriever()

    in_scope_total = 0
    in_scope_hits = 0
    oos_total = 0
    oos_refused = 0

    print(f"Running Golden Set Retrieval Evaluation ({len(cases)} cases)...\n")
    for c in cases:
        results, refused = retriever.search(c["question"], top_k=5)
        if c["out_of_scope"]:
            oos_total += 1
            ok = refused or len(results) == 0
            oos_refused += int(ok)
            print(f"[{'PASS' if ok else 'FAIL'}] {c['id']} (OOS): refused={refused}")
        else:
            in_scope_total += 1
            blob = " ".join(f"{r['title']} {r['article_or_section']} {r['text']}" for r in results).lower()
            ok = (not refused) and (c["expected_source"].lower() in blob)
            in_scope_hits += int(ok)
            top1 = results[0]["title"] if results else "NONE"
            print(f"[{'PASS' if ok else 'FAIL'}] {c['id']} ({c['track']}): top1={top1}")

    print("\n=== Retrieval & Refusal Summary ===")
    print(f"  Retrieval Hit Rate     : {in_scope_hits}/{in_scope_total} ({100*in_scope_hits/max(1,in_scope_total):.1f}%)")
    print(f"  Out-of-Scope Refusal   : {oos_refused}/{oos_total} ({100*oos_refused/max(1,oos_total):.1f}%)")

    if args.e2e:
        router = MultiModelRouter()
        ver_rates = []
        latencies = []
        print("\nRunning End-to-End Pipeline Evaluation (first 4 cases)...")
        for c in cases[:4]:
            t0 = time.perf_counter()
            rep = run_legal_pipeline(ReportRequest(question=c["question"], user_mode="Advocate"), retriever, router)
            lat = time.perf_counter() - t0
            latencies.append(lat)
            v = rep.verification_summary
            rate = 100.0 if v.verified_count > 0 and v.removed_unverified_count == 0 else (
                100.0 * v.verified_count / max(1, v.total_draft_citations)
            )
            ver_rates.append(rate)
            print(f"  {c['id']}: {v.verified_count} verified, {v.removed_unverified_count} removed, {lat:.1f}s")
        print(f"  Avg E2E Latency        : {sum(latencies)/len(latencies):.1f}s")
        print(f"  Avg Citation Pass Rate : {sum(ver_rates)/len(ver_rates):.1f}%")


if __name__ == "__main__":
    main()
