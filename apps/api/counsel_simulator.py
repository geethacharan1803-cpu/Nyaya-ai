"""Nyaya Counsel Simulator: Case Loophole Scanner, Opposing Counsel Cross-Exam & Senior Judge Verdict."""
import logging
import uuid
from typing import Any

import pymupdf
from sarvamai import SarvamAI

from config import settings
from pipeline import _language_directive, _norm_str, _norm_str_list, detect_text_language
from retriever import HybridRetriever
from router import MultiModelRouter
from tavily_search import search_indian_law

logger = logging.getLogger("nyaya.simulator")


def _extract_case_file_text(file_bytes: bytes, filename: str) -> str:
    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
            pages_text = [page.get_text("text") or "" for page in doc]
            doc.close()
            extracted = "\n".join(pages_text).strip()
            return extracted[:6000] if extracted else f"[Uploaded PDF: {filename} — scanned/image PDF]"
        except Exception as exc:
            logger.warning("PDF extraction failed for %s: %s", filename, exc)
            return f"[Uploaded PDF: {filename}]"
    if lower.endswith((".txt", ".md")):
        return file_bytes.decode("utf-8", errors="ignore")[:6000]
    return f"[Uploaded Case Document/Image: {filename}]"


def _transcribe_audio(audio_bytes: bytes, content_type: str | None) -> tuple[str, str]:
    if not settings.SARVAM_API_KEY:
        raise RuntimeError("SARVAM_API_KEY is not configured in .env.")
    sarvam = SarvamAI(api_subscription_key=settings.SARVAM_API_KEY)
    clean_mime = (content_type or "audio/webm").split(";")[0].strip() or "audio/webm"
    stt_res = sarvam.speech_to_text.transcribe(
        file=("recording.webm", audio_bytes, clean_mime),
        model="saaras:v4",
        language_code="unknown",
    )
    transcript = (getattr(stt_res, "transcript", None) or "").strip()
    lang = getattr(stt_res, "language_code", None) or "en-IN"
    if lang not in ("te-IN", "hi-IN", "en-IN"):
        lang = "en-IN"
    return transcript, lang


def start_counsel_simulation(
    case_text: str,
    file_bytes: bytes | None,
    filename: str | None,
    audio_bytes: bytes | None,
    audio_content_type: str | None,
    retriever: HybridRetriever,
    router: MultiModelRouter,
) -> dict[str, Any]:
    request_id = f"sim-{str(uuid.uuid4())[:8]}"
    detected_lang = "en-IN"
    parts: list[str] = []

    if audio_bytes and len(audio_bytes) > 100:
        transcript, detected_lang = _transcribe_audio(audio_bytes, audio_content_type)
        if transcript:
            parts.append(transcript)

    if case_text.strip():
        parts.append(case_text.strip())
        if detected_lang == "en-IN":
            detected_lang = detect_text_language(case_text)

    if file_bytes and filename:
        extracted = _extract_case_file_text(file_bytes, filename)
        parts.append(f"CASE DOCUMENT ({filename}):\n{extracted}")

    combined_brief = "\n\n".join(parts).strip()
    if not combined_brief:
        raise RuntimeError("Please upload a case file, speak, or type a case brief to start.")

    chunks, _ = retriever.search(combined_brief[:500], top_k=5)
    live_results = search_indian_law(combined_brief[:300])
    sources_xml = "\n".join(
        f"<SOURCE id=\"{c['chunk_id']}\" doc=\"{c['title']}\" section=\"{c['article_or_section']}\">{c['text']}</SOURCE>"
        for c in chunks
    )
    live_xml = "\n".join(
        f"<LIVE_WEB_SOURCE title=\"{ls['title']}\" url=\"{ls['url']}\">{ls['snippet']}</LIVE_WEB_SOURCE>"
        for ls in live_results
    )

    lang_rule = _language_directive(detected_lang)
    sys_prompt = (
        "You are an Indian Courtroom Case Loophole Scanner & Senior Opposing Counsel Simulator.\n"
        f"{lang_rule}\n"
        "Analyze the junior lawyer's case brief and:\n"
        "1. Identify the TOP 3 weaknesses, evidentiary gaps (explicitly checking if digital evidence needs a "
        "Section 63 Bharatiya Sakshya Adhiniyam / Sec 65B Evidence Act certificate), or procedural/limitation loopholes.\n"
        "2. Ask ONE sharp, realistic opening cross-examination question in character as Opposing Counsel.\n"
        "Return ONLY valid JSON:\n"
        '{"case_flaws": ["Flaw 1", "Flaw 2", "Flaw 3"], "opposing_counsel_opening": "Sharp courtroom question..."}'
    )
    usr_prompt = (
        f"LOCAL SOURCES:\n{sources_xml or 'NONE'}\n\n"
        f"LIVE INDIAN LEGAL SOURCES:\n{live_xml or 'NONE'}\n\n"
        f"<CASE_BRIEF>\n{combined_brief}\n</CASE_BRIEF>"
    )

    res_json, prov, mod = router.call_json(
        route_name="advocate_balanced",
        system_prompt=sys_prompt,
        user_prompt=usr_prompt,
        request_id=request_id,
        query_for_hash=combined_brief[:200],
        stage="simulator_start",
    )

    flaws = _norm_str_list(res_json.get("case_flaws"))[:3]
    if not flaws:
        flaws = [
            "Check documentary admissibility and Section 63 BSA (formerly Sec 65B) certification for any digital proof.",
            "Verify statutory limitation period and territorial jurisdiction before filing.",
            "Strengthen corroborating witness or official record evidence.",
        ]
    opening = _norm_str(
        res_json.get("opposing_counsel_opening") or res_json.get("case_summary"),
        "Counsel, before we proceed on merits, how do you establish maintainability and strict evidentiary proof for your client's claim?",
    )

    return {
        "request_id": request_id,
        "case_brief": combined_brief,
        "language_code": detected_lang,
        "case_flaws": flaws,
        "opposing_counsel_opening": opening,
        "live_sources": live_results,
        "model_used": f"{prov}/{mod}",
    }


def argue_counsel_simulation(
    reply_text: str,
    audio_bytes: bytes | None,
    audio_content_type: str | None,
    session_history: list[dict[str, str]],
    case_brief: str,
    language_code: str,
    action: str,
    retriever: HybridRetriever,
    router: MultiModelRouter,
) -> dict[str, Any]:
    request_id = f"sim-{str(uuid.uuid4())[:8]}"
    effective_lang = language_code if language_code in ("te-IN", "hi-IN", "en-IN") else "en-IN"
    lawyer_input = reply_text.strip()

    if audio_bytes and len(audio_bytes) > 100:
        transcript, stt_lang = _transcribe_audio(audio_bytes, audio_content_type)
        if transcript:
            lawyer_input = transcript
            effective_lang = stt_lang

    history_str = "\n".join(
        f"{m.get('role', 'user').upper()}: {m.get('content', '')}" for m in session_history[-12:]
    )
    lang_rule = _language_directive(effective_lang)

    if action == "judge_verdict":
        sys_prompt = (
            "You are a Senior Indian High Court / Trial Judge evaluating a junior lawyer's courtroom cross-examination.\n"
            f"{lang_rule}\n"
            "Score their performance from 1 to 10, list strong arguments they made, and list missed Indian legal "
            "sections (BNS/BNSS/BSA/CPA/Constitution), precedents, and loophole fixes.\n"
            "Return ONLY valid JSON:\n"
            '{"score_out_of_10": 7, "strong_arguments": ["..."], "missed_sections_and_fixes": ["..."], "overall_remarks": "..."}'
        )
        usr_prompt = (
            f"CASE BRIEF:\n{case_brief[:2500]}\n\n"
            f"COURTROOM TRANSCRIPT:\n{history_str}\n"
            + (f"\nFINAL COUNSEL SUBMISSION:\n{lawyer_input}" if lawyer_input else "")
        )
        res_json, prov, mod = router.call_json(
            route_name="advocate_balanced",
            system_prompt=sys_prompt,
            user_prompt=usr_prompt,
            request_id=request_id,
            query_for_hash=case_brief[:200],
            stage="simulator_verdict",
        )
        try:
            score = max(1, min(10, int(res_json.get("score_out_of_10", 7))))
        except Exception:
            score = 7

        return {
            "mode": "judge_verdict",
            "request_id": request_id,
            "language_code": effective_lang,
            "score_out_of_10": score,
            "strong_arguments": _norm_str_list(res_json.get("strong_arguments")) or ["Clear presentation of core facts."],
            "missed_sections_and_fixes": _norm_str_list(res_json.get("missed_sections_and_fixes"))
            or ["Cite exact statutory provisions and attach Section 63 BSA certification for electronic records."],
            "overall_remarks": _norm_str(
                res_json.get("overall_remarks") or res_json.get("case_summary"),
                "Good effort. Focus on tighter statutory citations and pre-empting evidentiary objections.",
            ),
            "model_used": f"{prov}/{mod}",
        }

    # Continue cross-examination as Opposing Counsel
    if not lawyer_input:
        raise RuntimeError("Please enter or speak your courtroom argument.")

    chunks, _ = retriever.search(lawyer_input[:300], top_k=3)
    sources_xml = "\n".join(
        f"<SOURCE id=\"{c['chunk_id']}\" doc=\"{c['title']}\">{c['text']}</SOURCE>" for c in chunks
    )
    sys_prompt = (
        "You are an experienced Indian Opposing Counsel conducting a sharp, realistic courtroom cross-examination.\n"
        f"{lang_rule}\n"
        "Challenge the junior lawyer's latest submission by pointing out legal/evidentiary weaknesses, burden of proof, "
        "Section 63 BSA / statutory compliance, or factual contradictions, and end with a pointed courtroom question. "
        "Keep it under 120 words.\n"
        'Return ONLY valid JSON: {"reply": "..."}'
    )
    usr_prompt = (
        f"CASE BRIEF:\n{case_brief[:2000]}\n\n"
        f"COURTROOM HISTORY:\n{history_str}\n\n"
        f"RELEVANT LAW:\n{sources_xml or 'NONE'}\n\n"
        f"JUNIOR LAWYER'S ARGUMENT:\n{lawyer_input}"
    )

    res_json, prov, mod = router.call_json(
        route_name="advocate_balanced",
        system_prompt=sys_prompt,
        user_prompt=usr_prompt,
        request_id=request_id,
        query_for_hash=lawyer_input,
        stage="simulator_argue",
    )

    return {
        "mode": "argue",
        "request_id": request_id,
        "transcript": lawyer_input,
        "language_code": effective_lang,
        "reply": _norm_str(res_json.get("reply") or res_json.get("case_summary"), "Please substantiate that point with admissible documentary proof."),
        "model_used": f"{prov}/{mod}",
    }
