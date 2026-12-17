# NYAYA AI — Agentic Indian Legal Intelligence & Multilingual Voice Platform

> **Research • Reason • Verify**  
> **Disclaimer:** NYAYA AI provides informational legal research, statutory mapping, and procedural guidance only. It is **not** formal legal advice or a court decision. High-stakes matters and filings require review by a qualified advocate.

---

## 1. Project Overview

**NYAYA AI** is an agentic, source-grounded B2B2C legal-tech platform built for Indian citizens, junior advocates, law students, SMEs, and legal-aid clinics. It turns plain-language spoken or typed legal problems (in **Telugu, Hindi, or English**) into verified, actionable legal reports backed by the **Constitution of India**, **Bharatiya Nyaya Sanhita (BNS) 2023**, **BNSS 2023**, **BSA 2023**, **Consumer Protection Act 2019**, **Motor Vehicles Act**, and live **Indian Kanoon / India Code / Supreme Court** sources.

### Core Platform Modules
1. **Citizen Legal Help:**
   - **6-Part Actionable Legal Output:** Case & Domain Analysis (with Fact & Negation Verification), Applicable Statutes & Constitutional Articles, Exact Next Process & Where to Approach (Police Station / Court / Portal), Courtroom/Police Statement Template, Required Documents Checklist, and Ready-to-Use Complaint/Notice Draft (`Copy`, `.txt` Download, `Print / Save PDF`).
   - **Courtroom Intelligence:** Adversarial *Opposing Counsel Simulator* (attack vs. rebuttal), *Statutory Limitation & Urgency Clock*, and *Evidence Readiness Score* with **Section 63 BSA** (electronic proof) alerts.
   - **Multi-Turn Follow-Up Chat & Manual Voice Playback:** Persistent `chat_history` with on-demand Sarvam TTS Play/Stop toggle.
   - **Verified Advocate Connect:** 1-Page Pre-Packaged Advocate Intake Brief modal (with BCI Rule 36 compliance notice).
   - **Vernacular Legal-Aid Kiosk Mode:** One-click high-contrast interface for CSCs, NGOs, and law college clinics.
2. **Nyaya Counsel Simulator** *(For Junior Lawyers & Law Students)*:
   - Upload case PDFs/images or speak/type briefs to scan **Top 3 Case Loopholes**, cross-examine live against **Opposing Counsel**, receive a **Senior Indian Judge Scorecard (1–10)**, and monitor statutory currency via **Citation Watch**.
3. **SME Contract & Legal Notice Risk Auditor:**
   - Upload vendor agreements or legal notices for **0–100 Risk Scoring**, **Red Flag Clause** detection with protective edits, **Missing Indian Protections**, and downloadable redlined summaries.

---

## 2. Complete Technology Stack

### Frontend (`apps/web`)
| Package / Tool | Version / Role |
| :--- | :--- |
| **React + React DOM** | `^18.3.1` — Component-based Case Workbench & Simulator UI |
| **TypeScript** | `^5.7.2` — Strict type safety across API contracts |
| **Vite** | `^6.0.5` — Fast dev server (`:5173`) with `/api` proxy to `:8000` |
| **Tailwind CSS (`@tailwindcss/postcss`)** | `^4.0.0` — Navy (`#0F2444`) & Gold (`#D4A017`) legal theme |
| **Framer Motion** | `^11.15.0` — 3-second skippable SVG justice-scales intro animation |
| **Lucide React** | `^0.468.0` — Clean UI iconography |

### Backend & AI Layer (`apps/api`, `ingest/`, `eval/`)
| Package / Tool | Purpose |
| :--- | :--- |
| **Python + FastAPI + Uvicorn** | `fastapi>=0.115.0`, `uvicorn[standard]>=0.32.0` — REST + SSE streaming API (`:8000`) |
| **Pydantic** | `>=2.9.0` — Strict request/response validation |
| **Google GenAI SDK (`google-genai`)** | `>=1.0.0` — Primary Gemini reasoning (`gemini-3.8-flash` / `gemini-2.5-pro`) & embeddings |
| **OpenAI SDK (`openai`)** | `>=1.55.0` — Groq / OpenRouter compatible client for Qwen3 & GPT-OSS failover |
| **Sarvam AI SDK (`sarvamai`)** | `>=0.1.0` — `saaras:v4` ASR & `bulbul:v4-flash` TTS (Telugu, Hindi, English) |
| **Tavily SDK (`tavily-python`)** | `>=0.5.0` — Live Indian legal web search |
| **ChromaDB + ONNX MiniLM + BM25** | `chromadb>=0.5.20`, `rank-bm25>=0.2.2` — Local Hybrid Vector + Keyword RAG (`489` chunks) |
| **PyMuPDF (`pymupdf`)** | `>=1.24.10` — PDF extraction & scanned-page detection |
| **SQLite (`data/nyaya.db`)** | Persistence for saved matters, feedback, and DPDP-aligned hashed `audit_logs` |
| **PyYAML, Python-Dotenv, Pytest** | `models.yaml` routing, `.env` secrets, and automated unit tests |

---

## 3. API Keys & External Integrations

Configure all keys in `.env` (see `.env.example` — never commit `.env` to Git):

| Environment Variable | Provider & Model | Role in NYAYA AI |
| :--- | :--- | :--- |
| **`GEMINI_API_KEY`** | Google AI Studio (`gemini-3.8-flash` / `gemini-2.5-pro`) | **Primary Legal Reasoning:** Fact & negation extraction, Constitutional & BNS/BNSS/Civil mapping, 6-part action plan, and formal legal draft generation with `response_mime_type="application/json"`. |
| **`GROQ_API_KEY`** | Groq Cloud (`qwen/qwen3.8-27b`, `openai/gpt-oss-20b` / `120b`) | **Cross-Model Verification & Failover:** Non-blocking Qwen3 citation verifier (5s timeout) and automatic zero-crash failover if Gemini is unavailable or rate-limited. |
| **`SARVAM_API_KEY`** | Sarvam AI (`saaras:v4`, `bulbul:v4-flash`) | **Multilingual Voice I/O:** Automatic language-detecting speech-to-text (`language_code="unknown"` for `te-IN`, `hi-IN`, `en-IN`) and single-language MP3 playback (`arya_te_conversational`, `kavya_hi_conversational`, `simran_en_customer`). |
| **`TAVILY_API_KEY`** | Tavily Search (`search_depth="basic"`) | **Live Official Indian Legal Retrieval:** Domain-restricted real-time search over `indiankanoon.org`, `indiacode.nic.in`, `sci.gov.in`, and `edaakhil.nic.in` (gracefully falls back to `[]` if unavailable). |

---

## 4. End-to-End System Architecture & Workflow

```mermaid
graph TD
    U["User (Citizen / Lawyer / Student / Kiosk)"] -->|"Text, PDF/Image, or Mic Audio"| W["React + Vite Frontend (apps/web)"]
    W -->|"POST /api/report/stream, /api/voice-chat, /api/chat, /api/tts"| A["FastAPI Backend (apps/api/main.py)"]

    A -->|"Audio Upload"| S_ASR["Sarvam AI saaras:v4 ASR (Auto-Detect te-IN / hi-IN / en-IN)"]
    S_ASR -->|"Transcript + Detected Language"| P["Unified Legal Pipeline (pipeline.py)"]
    A -->|"Typed Text + chat_history"| P

    P -->|"1. Hybrid Search"| RAG["ChromaDB + BM25 Local Corpus (489 Chunks)"]
    P -->|"2. Live Legal Search"| TAV["Tavily Search (indiankanoon, indiacode, sci, edaakhil)"]
    RAG -->|"Local Sources"| R["3-Key Waterfall Router (router.py + safe_parse_response)"]
    TAV -->|"Live URLs & Snippets"| R

    R -->|"Primary"| GEM["Google Gemini (gemini-3.8-flash)"]
    R -->|"Automatic Failover"| GROQ["Groq Cloud (qwen3.8-27b / gpt-oss)"]
    GEM -->|"Structured Legal JSON"| VER["Qwen3 Non-Blocking Verifier (verifier.py)"]
    GROQ -->|"Structured Legal JSON"| VER

    VER -->|"6-Part Plan + Opposing Counsel + Deadline + Sec 63 BSA + Draft"| W
    W -->|"Manual Speaker Play/Stop Toggle"| S_TTS["Sarvam AI bulbul:v4-flash TTS (Single-Language MP3)"]
```

### Step-by-Step Request Lifecycle
1. **Input Capture:** User speaks via microphone (Telugu, Hindi, or English) or types into `apps/web`.
2. **Voice Transcription (if spoken):** `apps/api/voice.py` sends sanitized `recording.webm` to Sarvam `saaras:v4` (`language_code="unknown"`), obtaining the transcript and `te-IN` / `hi-IN` / `en-IN`.
3. **Hybrid + Live Retrieval:** `retriever.py` queries local ChromaDB + BM25 (465 Constitution Articles + CPA 2019 + BNS/BNSS + 10 landmark judgments), while `tavily_search.py` fetches live judgments and statutes from official Indian legal domains.
4. **Fact/Negation Check & Reasoning:** `pipeline.py` runs `router.py` (Gemini primary → Groq failover, protected by `safe_parse_response`) to handle negations accurately and generate the 6-part action plan, Opposing Counsel counter-arguments, Limitation Clock, Evidence Readiness Score (with Section 63 BSA alert), and Complaint Draft in the user's exact language.
5. **Cross-Model Verification & Playback:** `verifier.py` validates local citations and runs a non-blocking 5s Qwen3 check. The UI renders all fields via `renderSafeText()`, and clicking any **Speaker** icon triggers on-demand Sarvam `bulbul:v4-flash` MP3 playback.

---

## 5. Folder & File Structure Breakdown

```text
NYAYA AI/
├── .env.example                    # Template for API keys, models, CORS, and thresholds
├── models.yaml                     # Multi-model routing rules (intake, citizen, advocate, student, verifier)
├── README.md                       # Project documentation
├── apps/
│   ├── api/
│   │   ├── main.py                 # FastAPI entrypoint (/api/health, /report/stream, /voice-chat, /chat, /tts, /counsel-simulator/*, /contract-audit, /citation-watch)
│   │   ├── config.py               # Environment & path settings loader
│   │   ├── schemas.py              # Pydantic request/response models (7-part legal & simulator schemas)
│   │   ├── router.py               # 3-key waterfall LLM router + crash-proof safe_parse_response()
│   │   ├── pipeline.py             # Unified RAG + Tavily legal pipeline, negation rules & multi-turn chat
│   │   ├── verifier.py             # Deterministic code check + non-blocking Qwen3 entailment verifier
│   │   ├── retriever.py            # ChromaDB + BM25 hybrid search with RRF & BNS<->IPC expansion
│   │   ├── local_embed.py          # Local ONNX all-MiniLM-L6-v2 embedding function
│   │   ├── tavily_search.py        # Domain-restricted Tavily Indian legal search helper
│   │   ├── voice.py                # Sarvam AI saaras:v4 ASR & bulbul:v4-flash TTS service
│   │   ├── counsel_simulator.py    # Loophole scanner, Opposing Counsel cross-exam & Senior Judge verdict
│   │   ├── b2b2c.py                # SME Contract Risk Auditor & Citation Watch currency monitor
│   │   ├── db.py                   # SQLite persistence (matters, feedback, SHA-256 hashed audit_logs)
│   │   ├── requirements.txt        # Python dependencies
│   │   ├── smoke_test.py           # Step 1 health & API key smoke test
│   │   └── test_api.py             # Pytest unit & integration tests
│   └── web/
│       ├── package.json            # Frontend dependencies (React 18, Vite 6, Tailwind v4, Framer Motion)
│       ├── vite.config.ts          # Vite config with /api proxy to http://127.0.0.1:8000
│       └── src/
│           ├── App.tsx             # Main app: Dual/Triple tabs, Legal-Aid Kiosk Mode, Multi-Turn Chat & Speaker toggle
│           ├── types.ts            # TypeScript interfaces for reports, voice, and chat turns
│           ├── utils/renderSafeText.ts # Strict string sanitizer preventing [object Object] UI bugs
│           └── components/
│               ├── ReportView.tsx        # 6-part report, Opposing Counsel, Urgency Clock, Sec 63 BSA, Draft Download & Advocate Connect modal
│               ├── CounselSimulator.tsx  # Junior Lawyer Simulator, Judge Scorecard & Citation Watch
│               ├── ContractAudit.tsx     # SME Contract & Legal Notice Risk Auditor tab
│               ├── NyayaLogo.tsx         # Original 24-spoke Justice Wheel + Scales + Book SVG & intro animation
│               ├── CorpusExplorer.tsx    # Constitution & Case-Law browser component
│               └── LegalSystemDiagram.tsx# Indian Legal System hierarchy diagram
├── ingest/
│   ├── fetch_corpus.py             # Downloads Constitution JSON & prepares statutory/judgment corpus
│   ├── ingest.py                   # Chunks & indexes corpus into ChromaDB + data/processed/chunks.jsonl
│   └── test_retrieval.py           # 15-query hybrid retrieval benchmark
└── eval/
    ├── golden_set.json             # 15-case evaluation benchmark (Constitutional, Consumer, Medical, OOS)
    └── run_eval.py                 # Measures Retrieval Hit Rate, Refusal Rate, Latency & Citation Pass Rate
```

---

## 6. Local Setup, Run & Evaluation Commands (PowerShell)

### 1. Configure Environment & Ingest Corpus
```powershell
Copy-Item .env.example .env
# Edit .env and add your GEMINI_API_KEY, GROQ_API_KEY, SARVAM_API_KEY, and TAVILY_API_KEY

# Optional: re-ingest the local legal corpus into ChromaDB
.\.venv\Scripts\python.exe ingest\ingest.py
```

### 2. Start the FastAPI Backend (Port `8000`)
```powershell
.\.venv\Scripts\uvicorn.exe main:app --app-dir apps/api --host 127.0.0.1 --port 8000
```

### 3. Start the React Frontend (Port `5173`)
```powershell
Set-Location apps\web
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
Open **http://127.0.0.1:5173/** in your browser.

### 4. Run Tests & Evaluation Benchmark
```powershell
# Backend unit & API tests
.\.venv\Scripts\pytest.exe apps\api\test_api.py -v

# Retrieval + End-to-End Golden Set Evaluation
.\.venv\Scripts\python.exe eval\run_eval.py --e2e
```
