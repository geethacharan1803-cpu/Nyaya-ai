"""Unified Sarvam AI Voice-to-Voice Service routed through the main NYAYA AI pipeline."""
import logging
from typing import Any

from sarvamai import SarvamAI

from config import settings
from pipeline import run_followup_chat, run_legal_pipeline
from retriever import HybridRetriever
from router import MultiModelRouter
from schemas import ChatMessage, FollowUpChatRequest, ReportRequest, UserMode

logger = logging.getLogger("nyaya.voice")

SPEAKER_MAP = {
    "te-IN": ("arya_te_conversational", "kavitha_te_conversation"),
    "hi-IN": ("kavya_hi_conversational", "kavya"),
    "en-IN": ("simran_en_customer", "simran"),
}


def _get_sarvam_client() -> SarvamAI:
    if not settings.SARVAM_API_KEY:
        raise RuntimeError("SARVAM_API_KEY is not configured in .env.")
    return SarvamAI(api_subscription_key=settings.SARVAM_API_KEY)


def synthesize_tts(text: str, language_code: str) -> dict[str, Any]:
    """Convert text to a single MP3 base64 clip using Sarvam bulbul:v4-flash."""
    client = _get_sarvam_client()
    lang = language_code if language_code in SPEAKER_MAP else "en-IN"
    speaker, fallback_speaker = SPEAKER_MAP[lang]
    spoken_text = text.strip()[:2400]

    try:
        res = client.text_to_speech.convert(
            text=spoken_text,
            language_code=lang,
            speaker=speaker,
            model="bulbul:v4-flash",
            output_audio_codec="mp3",
            enable_preprocessing=True,
        )
    except Exception as exc:
        logger.warning("TTS speaker %s failed (%s), retrying with %s", speaker, exc, fallback_speaker)
        res = client.text_to_speech.convert(
            text=spoken_text,
            language_code=lang,
            speaker=fallback_speaker,
            model="bulbul:v4-flash",
            output_audio_codec="mp3",
            enable_preprocessing=True,
        )

    audios = getattr(res, "audios", None) or []
    return {
        "language_code": lang,
        "speaker": speaker,
        "mime_type": "audio/mpeg",
        "audio_base64": audios[0] if audios else "",
    }


def _format_spoken_summary(report: dict[str, Any]) -> str:
    """Build a concise, natural spoken summary from the full structured report."""
    parts: list[str] = []
    if report.get("case_nature"):
        parts.append(f"{report['case_nature']}: {report.get('case_nature_reason', '')}")
    if report.get("case_summary"):
        parts.append(report["case_summary"])
    provs = [p.get("provision", "") for p in report.get("relevant_provisions", [])[:3] if p.get("provision")]
    if provs:
        parts.append(" | ".join(provs))
    steps = [s.get("title", "") for s in report.get("filing_roadmap", [])[:3] if s.get("title")]
    if steps:
        parts.append(" -> ".join(steps))
    return "\n".join(parts)[:1800]


def handle_voice_consultation(
    audio_bytes: bytes,
    content_type: str | None,
    user_mode: UserMode,
    chat_history: list[ChatMessage],
    retriever: HybridRetriever,
    router: MultiModelRouter,
) -> dict[str, Any]:
    sarvam = _get_sarvam_client()
    clean_mime = (content_type or "audio/webm").split(";")[0].strip() or "audio/webm"

    # 1. Transcribe & auto-detect language via Sarvam saaras:v4
    stt_res = sarvam.speech_to_text.transcribe(
        file=("recording.webm", audio_bytes, clean_mime),
        model="saaras:v4",
        language_code="unknown",
    )
    transcript = (getattr(stt_res, "transcript", None) or "").strip()
    detected_lang = getattr(stt_res, "language_code", None) or "en-IN"
    if detected_lang not in ("te-IN", "hi-IN", "en-IN"):
        detected_lang = "en-IN"

    if not transcript:
        raise RuntimeError("Could not transcribe speech from the audio recording. Please speak clearly and try again.")

    # 2. Route through the EXACT SAME unified pipeline as text
    if chat_history:
        # Multi-turn follow-up on active case
        followup = run_followup_chat(
            FollowUpChatRequest(
                question=transcript,
                user_mode=user_mode,
                language_code=detected_lang,
                chat_history=chat_history,
            ),
            retriever,
            router,
        )
        reply_text = followup["reply"]
        clip = synthesize_tts(reply_text, detected_lang)
        return {
            "mode": "followup",
            "request_id": followup["request_id"],
            "transcript": transcript,
            "language_code": detected_lang,
            "reply": reply_text,
            "speaker": clip["speaker"],
            "mime_type": clip["mime_type"],
            "audio_base64": clip["audio_base64"],
            "live_sources": followup["live_sources"],
            "model_used": followup["model_used"],
            "report": None,
            "disclaimer": followup["disclaimer"],
        }

    # Initial case consultation -> full structured report + spoken summary
    report_obj = run_legal_pipeline(
        ReportRequest(
            question=transcript,
            user_mode=user_mode,
            response_language=detected_lang,
        ),
        retriever,
        router,
    )
    report_dict = report_obj.model_dump()
    spoken_text = _format_spoken_summary(report_dict)
    clip = synthesize_tts(spoken_text, detected_lang)

    return {
        "mode": "initial_report",
        "request_id": report_obj.request_id,
        "transcript": transcript,
        "language_code": detected_lang,
        "reply": spoken_text,
        "speaker": clip["speaker"],
        "mime_type": clip["mime_type"],
        "audio_base64": clip["audio_base64"],
        "live_sources": report_dict.get("live_sources", []),
        "model_used": f"{report_obj.routed_to.provider}/{report_obj.routed_to.model_id}",
        "report": report_dict,
        "disclaimer": report_obj.disclaimer,
    }
