"""NYAYA AI FastAPI Backend Entrypoint."""
import json
import logging
import queue
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from config import settings
from db import count_today_requests, get_matter, init_db, list_matters, save_feedback
from pipeline import run_followup_chat, run_legal_pipeline
from retriever import HybridRetriever
from router import MultiModelRouter
from schemas import ChatMessage, FeedbackRequest, FollowUpChatRequest, ReportRequest, TTSRequest, UserMode
from b2b2c import check_citation_watch, extract_contract_text, run_contract_audit
from counsel_simulator import argue_counsel_simulation, start_counsel_simulation
from voice import handle_voice_consultation, synthesize_tts

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("nyaya.api")

retriever: HybridRetriever | None = None
router: MultiModelRouter | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global retriever, router
    init_db()
    settings.CHROMA_DB_DIR.mkdir(parents=True, exist_ok=True)
    settings.RAW_DATA_DIR.mkdir(parents=True, exist_ok=True)
    retriever = HybridRetriever()
    router = MultiModelRouter()
    logger.info(
        "NYAYA AI API initialized. Loaded %d corpus chunks.",
        len(retriever.chunks),
    )
    yield


app = FastAPI(
    title="NYAYA AI API",
    description="Source-grounded Indian legal research assistant with citation verification.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=False if "*" in settings.ALLOWED_ORIGINS else True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    """Return service status and configured providers (never exposing secrets)."""
    return {
        "status": "ok",
        "service": "nyaya-ai-api",
        "providers": {
            "gemini_configured": bool(
                settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your_gemini_api_key_here"
            ),
            "groq_configured": bool(settings.GROQ_API_KEY),
            "openrouter_configured": bool(settings.OPENROUTER_API_KEY),
        },
        "models": {
            "gemini_flash": settings.GEMINI_FLASH_MODEL,
            "gemini_pro": settings.GEMINI_PRO_MODEL,
            "embed_model": retriever.embed_model if retriever else settings.EMBED_MODEL,
            "groq_qwen": settings.GROQ_QWEN_MODEL,
        },
        "corpus_ready": settings.PROCESSED_CHUNKS_PATH.exists(),
        "corpus_chunks": len(retriever.chunks) if retriever else 0,
    }


def _ensure_ready() -> tuple[HybridRetriever, MultiModelRouter]:
    if retriever is None or router is None:
        raise HTTPException(status_code=503, detail="Service is still initializing.")
    if not retriever.chunks:
        raise HTTPException(status_code=503, detail="Legal corpus not ingested yet. Run ingest/ingest.py.")
    if count_today_requests() >= settings.DAILY_REQUEST_CAP:
        raise HTTPException(status_code=429, detail="Daily demo request cap reached.")
    return retriever, router


@app.post("/api/report")
def generate_report(req: ReportRequest):
    ret, rtr = _ensure_ready()
    try:
        return run_legal_pipeline(req, ret, rtr)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Pipeline error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to generate legal report.") from exc


@app.post("/api/report/stream")
def generate_report_stream(req: ReportRequest):
    ret, rtr = _ensure_ready()
    ev_queue: queue.Queue[dict | None] = queue.Queue()

    def progress_cb(stage: str, message: str) -> None:
        ev_queue.put({"type": "progress", "stage": stage, "message": message})

    def worker() -> None:
        try:
            report = run_legal_pipeline(req, ret, rtr, progress_cb=progress_cb)
            ev_queue.put({"type": "report", "data": report.model_dump()})
        except Exception as exc:
            logger.exception("Streaming pipeline error: %s", exc)
            ev_queue.put({"type": "error", "message": str(exc)})
        finally:
            ev_queue.put(None)

    threading.Thread(target=worker, daemon=True).start()

    def event_stream():
        while True:
            item = ev_queue.get()
            if item is None:
                break
            yield f"data: {json.dumps(item, ensure_ascii=False)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/api/corpus/browse")
def browse_corpus(
    doc_type: str | None = Query(default=None, description="constitution, statute, judgment, mapping"),
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=60, ge=1, le=200),
):
    if retriever is None:
        return {"items": []}
    return {"items": retriever.browse(doc_type=doc_type, search=search, limit=limit)}


@app.get("/api/matters")
def get_matters():
    return {"items": list_matters()}


@app.get("/api/matters/{matter_id}")
def get_single_matter(matter_id: str):
    matter = get_matter(matter_id)
    if not matter:
        raise HTTPException(status_code=404, detail="Matter not found.")
    return matter


@app.post("/api/feedback")
def submit_feedback(req: FeedbackRequest):
    save_feedback(req.matter_id, req.rating, req.comment)
    return {"status": "saved"}


@app.post("/api/chat")
def followup_chat(req: FollowUpChatRequest):
    ret, rtr = _ensure_ready()
    try:
        return run_followup_chat(req, ret, rtr)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Follow-up chat error: %s", exc)
        raise HTTPException(status_code=500, detail="Follow-up chat failed.") from exc


@app.post("/api/tts")
def text_to_speech_endpoint(req: TTSRequest):
    try:
        return synthesize_tts(req.text, req.language_code)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("TTS error: %s", exc)
        raise HTTPException(status_code=500, detail=f"TTS failed: {exc}") from exc


@app.post("/api/voice-chat")
async def voice_chat(
    file: UploadFile = File(...),
    user_mode: UserMode = Form(default="Citizen"),
    chat_history: str = Form(default="[]"),
):
    ret, rtr = _ensure_ready()
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    try:
        parsed_history = [ChatMessage(**m) for m in json.loads(chat_history or "[]")]
    except Exception:
        parsed_history = []
    try:
        return handle_voice_consultation(
            audio_bytes=audio_bytes,
            content_type=file.content_type,
            user_mode=user_mode,
            chat_history=parsed_history,
            retriever=ret,
            router=rtr,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Voice consultation error: %s", exc)
        raise HTTPException(status_code=500, detail=f"Voice consultation failed: {exc}") from exc


@app.post("/api/counsel-simulator/start")
async def counsel_simulator_start(
    case_text: str = Form(default=""),
    case_file: UploadFile | None = File(default=None),
    audio_file: UploadFile | None = File(default=None),
):
    ret, rtr = _ensure_ready()
    file_bytes = await case_file.read() if case_file else None
    audio_bytes = await audio_file.read() if audio_file else None
    try:
        return start_counsel_simulation(
            case_text=case_text,
            file_bytes=file_bytes,
            filename=case_file.filename if case_file else None,
            audio_bytes=audio_bytes,
            audio_content_type=audio_file.content_type if audio_file else None,
            retriever=ret,
            router=rtr,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Counsel simulator start error: %s", exc)
        raise HTTPException(status_code=500, detail=f"Simulator start failed: {exc}") from exc


@app.post("/api/counsel-simulator/argue")
async def counsel_simulator_argue(
    reply_text: str = Form(default=""),
    audio_file: UploadFile | None = File(default=None),
    session_history: str = Form(default="[]"),
    case_brief: str = Form(default=""),
    language_code: str = Form(default="en-IN"),
    action: str = Form(default="argue"),
):
    ret, rtr = _ensure_ready()
    audio_bytes = await audio_file.read() if audio_file else None
    try:
        parsed_history = json.loads(session_history or "[]")
    except Exception:
        parsed_history = []
    try:
        return argue_counsel_simulation(
            reply_text=reply_text,
            audio_bytes=audio_bytes,
            audio_content_type=audio_file.content_type if audio_file else None,
            session_history=parsed_history if isinstance(parsed_history, list) else [],
            case_brief=case_brief,
            language_code=language_code,
            action=action,
            retriever=ret,
            router=rtr,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Counsel simulator argue error: %s", exc)
        raise HTTPException(status_code=500, detail=f"Simulator argue failed: {exc}") from exc


@app.post("/api/contract-audit")
async def contract_audit(
    contract_text: str = Form(default=""),
    contract_file: UploadFile | None = File(default=None),
):
    _, rtr = _ensure_ready()
    file_bytes = await contract_file.read() if contract_file else None
    extracted = extract_contract_text(file_bytes, contract_file.filename if contract_file else None, contract_text)
    try:
        return run_contract_audit(extracted, rtr)
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Contract audit error: %s", exc)
        raise HTTPException(status_code=500, detail=f"Contract audit failed: {exc}") from exc


@app.post("/api/citation-watch")
def citation_watch(statutes: list[str]):
    _, rtr = _ensure_ready()
    try:
        return check_citation_watch(statutes, rtr)
    except Exception as exc:
        logger.exception("Citation watch error: %s", exc)
        raise HTTPException(status_code=500, detail=f"Citation watch failed: {exc}") from exc
