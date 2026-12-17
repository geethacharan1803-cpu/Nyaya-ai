"""2-Stage Citation Verifier: Deterministic Code Check + Cross-Model LLM Entailment Check."""
import logging
from typing import Any

from router import MultiModelRouter
from schemas import CitationItem, VerificationSummary

logger = logging.getLogger("nyaya.verifier")


def verify_report_draft(
    draft: dict[str, Any],
    retrieved_chunks: list[dict[str, Any]],
    router: MultiModelRouter,
    request_id: str,
    query_text: str,
    analysis_model_id: str,
) -> tuple[dict[str, Any], list[CitationItem], VerificationSummary]:
    """Verify every citation in the LLM draft against retrieved_chunks."""
    chunks_by_id = {c["chunk_id"]: c for c in retrieved_chunks}

    total_draft = 0
    removed_count = 0
    cited_ids_order: list[str] = []

    # 1. Deterministic Code Check on relevant_provisions
    verified_provisions = []
    for item in draft.get("relevant_provisions", []):
        total_draft += 1
        cid = str(item.get("chunk_id", "")).strip()
        if cid in chunks_by_id:
            verified_provisions.append(item)
            if cid not in cited_ids_order:
                cited_ids_order.append(cid)
        else:
            removed_count += 1
            logger.info("Removed unverified provision citation: %s (chunk_id=%s)", item.get("provision"), cid)
    draft["relevant_provisions"] = verified_provisions

    # 2. Deterministic Code Check on precedents
    verified_precedents = []
    for item in draft.get("precedents", []):
        total_draft += 1
        cid = str(item.get("chunk_id", "")).strip()
        if cid in chunks_by_id:
            # Force status_note from authoritative corpus metadata
            item["status_note"] = chunks_by_id[cid].get("status_note", item.get("status_note", "In force"))
            verified_precedents.append(item)
            if cid not in cited_ids_order:
                cited_ids_order.append(cid)
        else:
            removed_count += 1
            logger.info("Removed unverified precedent citation: %s (chunk_id=%s)", item.get("case_name"), cid)
    draft["precedents"] = verified_precedents

    # 3. Deterministic Code Check on filing_roadmap chunk_ids
    for step in draft.get("filing_roadmap", []):
        cid = step.get("chunk_id")
        if cid:
            total_draft += 1
            if cid in chunks_by_id:
                if cid not in cited_ids_order:
                    cited_ids_order.append(cid)
            else:
                removed_count += 1
                step["chunk_id"] = None

    # 4. Cross-Model LLM Entailment Check (checks claims against exact source text)
    verifier_model_used = "deterministic-code-only"
    cross_checked = False
    unsupported_ids: set[str] = set()

    if cited_ids_order:
        claims_to_check = []
        for p in verified_provisions:
            claims_to_check.append({"chunk_id": p["chunk_id"], "claim": f"{p.get('provision')}: {p.get('explanation')}"})
        for pr in verified_precedents:
            claims_to_check.append({"chunk_id": pr["chunk_id"], "claim": f"{pr.get('case_name')}: {pr.get('principle')}"})

        sources_block = "\n".join(
            f"<SOURCE id='{cid}'>\n{chunks_by_id[cid]['text']}\n</SOURCE>" for cid in cited_ids_order
        )
        sys_prompt = (
            "You are a strict legal citation verifier. Check each claim ONLY against its matching <SOURCE> text. "
            "Return JSON: {\"checks\": [{\"chunk_id\": \"...\", \"supported\": true/false, \"note\": \"short reason\"}]}"
        )
        usr_prompt = f"SOURCES:\n{sources_block}\n\nCLAIMS:\n{claims_to_check}"
        try:
            ver_json, v_prov, v_mod = router.call_json(
                route_name="verifier_crosscheck",
                system_prompt=sys_prompt,
                user_prompt=usr_prompt,
                request_id=request_id,
                query_for_hash=query_text,
                stage="verifier",
                timeout=5.0,
            )
            verifier_model_used = f"{v_prov}/{v_mod}"
            cross_checked = v_mod != analysis_model_id
            for chk in ver_json.get("checks", []):
                if chk.get("supported") is False:
                    unsupported_ids.add(str(chk.get("chunk_id", "")))
        except Exception as exc:
            logger.warning("LLM cross-check skipped due to error: %s", exc)

    # Filter out any claims flagged unsupported by LLM verifier
    if unsupported_ids:
        draft["relevant_provisions"] = [
            p for p in draft["relevant_provisions"] if p["chunk_id"] not in unsupported_ids
        ]
        draft["precedents"] = [
            p for p in draft["precedents"] if p["chunk_id"] not in unsupported_ids
        ]
        removed_count += len(unsupported_ids)

    # Build final CitationItem list from verified surviving chunk_ids
    citations: list[CitationItem] = []
    for cid in cited_ids_order:
        if cid in unsupported_ids:
            continue
        ch = chunks_by_id[cid]
        citations.append(
            CitationItem(
                chunk_id=cid,
                source=ch["title"],
                article_or_section=ch["article_or_section"],
                year=int(ch["year"]),
                court=ch["court"],
                status_note=ch["status_note"],
                page=int(ch["page"]),
                excerpt=ch["text"],
                verified=True,
                verification_note=(
                    f"Verified against source chunk ({verifier_model_used})"
                    if cross_checked
                    else "Code-verified against retrieved corpus chunk"
                ),
            )
        )

    summary = VerificationSummary(
        total_draft_citations=total_draft,
        verified_count=len(citations),
        removed_unverified_count=removed_count,
        verifier_model=verifier_model_used,
        cross_checked=cross_checked,
    )
    return draft, citations, summary
