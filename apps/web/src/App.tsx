import React, { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  History,
  Send,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  X,
  Mic,
  Square,
  Volume2,
  ExternalLink,
  RotateCcw,
  MessageSquare,
  Swords,
  ShieldCheck,
  FileSearch,
  Monitor,
  Printer,
} from "lucide-react";
import { IntroOverlay, NyayaLogo } from "./components/NyayaLogo";
import { ReportView } from "./components/ReportView";
import { CounselSimulator } from "./components/CounselSimulator";
import { ContractAudit } from "./components/ContractAudit";
import { ChatTurn, CitationItem, MatterSummary, ReportResponse, UserMode, VoiceChatResponse } from "./types";
import { renderSafeText } from "./utils/renderSafeText";
import { API_BASE_URL } from "./config";

const AGENT_STAGES = [
  { key: "understand", label: "Understand" },
  { key: "research", label: "Research" },
  { key: "challenge", label: "Challenge" },
  { key: "verify", label: "Verify" },
  { key: "guide", label: "Guide" },
];

export function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [appTab, setAppTab] = useState<"citizen" | "simulator" | "audit">("citizen");
  const [kioskMode, setKioskMode] = useState(false);
  const [userMode, setUserMode] = useState<UserMode>("Citizen");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentStage, setCurrentStage] = useState<string>("");
  const [stageMessage, setStageMessage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [matters, setMatters] = useState<MatterSummary[]>([]);

  // Multi-turn follow-up chat & Sarvam Voice state
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [followUpInput, setFollowUpInput] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [activeLang, setActiveLang] = useState<string>("en-IN");
  const [recordingTarget, setRecordingTarget] = useState<"initial" | "followup" | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [playingTurnId, setPlayingTurnId] = useState<string | null>(null);

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);
  const audioPlayerRef = React.useRef<HTMLAudioElement | null>(null);

  const [selectedSource, setSelectedSource] = useState<{
    title: string;
    section: string;
    year: number;
    court: string;
    status_note: string;
    page: number;
    text: string;
    verified?: boolean;
  } | null>(null);

  const loadMatters = () => {
    fetch(`${API_BASE_URL}/api/matters`)
      .then((r) => r.json())
      .then((d) => setMatters(d.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadMatters();
  }, []);

  const resetCase = () => {
    setReport(null);
    setMessages([]);
    setQuestion("");
    setFollowUpInput("");
    setSelectedSource(null);
    setErrorMsg(null);
    setActiveLang("en-IN");
  };

  const stopAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setPlayingTurnId(null);
  };

  const playAudioData = (turnId: string, base64Data: string, mimeType = "audio/mpeg") => {
    if (!base64Data) return;
    stopAudio();
    setPlayingTurnId(turnId);
    const audio = new Audio(`data:${mimeType};base64,${base64Data}`);
    audioPlayerRef.current = audio;
    audio.onended = () => setPlayingTurnId(null);
    audio.onerror = () => setPlayingTurnId(null);
    audio.play().catch(() => setPlayingTurnId(null));
  };

  const handleSpeakTurn = async (turn: ChatTurn) => {
    if (playingTurnId === turn.id) {
      stopAudio();
      return;
    }
    stopAudio();
    if (turn.audio_base64) {
      playAudioData(turn.id, turn.audio_base64, turn.mime_type || "audio/mpeg");
      return;
    }
    setPlayingTurnId(turn.id);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: turn.content,
          language_code: turn.language_code || activeLang || "en-IN",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "TTS failed");
      setMessages((prev) =>
        prev.map((m) => (m.id === turn.id ? { ...m, audio_base64: data.audio_base64, mime_type: data.mime_type } : m))
      );
      playAudioData(turn.id, data.audio_base64, data.mime_type || "audio/mpeg");
    } catch (err: unknown) {
      stopAudio();
      setErrorMsg(err instanceof Error ? err.message : "Audio playback failed.");
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      setErrorMsg("Please describe your legal issue.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    setReport(null);
    setMessages([]);
    setSelectedSource(null);
    setCurrentStage("understand");
    setStageMessage("Analyzing case nature and searching Indian legal sources...");

    try {
      const resp = await fetch(`${API_BASE_URL}/api/report/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          user_mode: userMode,
          response_language: "en-IN",
        }),
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const chunk of lines) {
          if (!chunk.startsWith("data: ")) continue;
          const payload = JSON.parse(chunk.slice(6));
          if (payload.type === "progress") {
            setCurrentStage(payload.stage);
            setStageMessage(payload.message);
          } else if (payload.type === "report") {
            const rep: ReportResponse = payload.data;
            setReport(rep);
            setActiveLang(rep.response_language || "en-IN");
            setMessages([
              { id: `u-${Date.now()}`, role: "user", content: trimmed, language_code: "en-IN" },
              {
                id: `a-${Date.now()}`,
                role: "assistant",
                content: `${rep.case_nature ? `[${rep.case_nature}] ` : ""}${rep.case_summary}`,
                language_code: rep.response_language || "en-IN",
                live_sources: rep.live_sources,
                model_used: `${rep.routed_to.provider}/${rep.routed_to.model_id}`,
              },
            ]);
            loadMatters();
          } else if (payload.type === "error") {
            throw new Error(payload.message);
          }
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate report.");
    } finally {
      setLoading(false);
    }
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (!q) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
      language_code: activeLang,
    };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setFollowUpInput("");
    setFollowUpLoading(true);
    setErrorMsg(null);

    try {
      const resp = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          user_mode: userMode,
          language_code: activeLang,
          chat_history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Follow-up failed");

      const aiTurn: ChatTurn = {
        id: data.request_id || `a-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        language_code: data.language_code || activeLang,
        live_sources: data.live_sources,
        model_used: data.model_used,
      };
      setMessages((prev) => [...prev, aiTurn]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Follow-up failed.");
    } finally {
      setFollowUpLoading(false);
    }
  };

  const toggleRecording = async (target: "initial" | "followup") => {
    if (recordingTarget && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingTarget(null);
      return;
    }

    try {
      setErrorMsg(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size < 100) return;

        setVoiceLoading(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "recording.webm");
          fd.append("user_mode", userMode);
          const historyPayload =
            target === "followup" ? messages.map((m) => ({ role: m.role, content: m.content })) : [];
          fd.append("chat_history", JSON.stringify(historyPayload));

          const resp = await fetch(`${API_BASE_URL}/api/voice-chat`, { method: "POST", body: fd });
          const data: VoiceChatResponse = await resp.json();
          if (!resp.ok) throw new Error((data as unknown as { detail?: string }).detail || "Voice consultation failed");

          setActiveLang(data.language_code || "en-IN");
          const uTurn: ChatTurn = {
            id: `u-${Date.now()}`,
            role: "user",
            content: data.transcript,
            language_code: data.language_code,
          };
          const aTurn: ChatTurn = {
            id: data.request_id || `a-${Date.now()}`,
            role: "assistant",
            content: data.reply,
            language_code: data.language_code,
            audio_base64: data.audio_base64,
            mime_type: data.mime_type,
            live_sources: data.live_sources,
            model_used: data.model_used,
          };

          if (data.report) {
            setReport(data.report);
            setQuestion(data.transcript);
            setMessages([uTurn, aTurn]);
            loadMatters();
          } else {
            setMessages((prev) => [...prev, uTurn, aTurn]);
          }
        } catch (err: unknown) {
          setErrorMsg(err instanceof Error ? err.message : "Voice consultation failed.");
        } finally {
          setVoiceLoading(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingTarget(target);
    } catch {
      setErrorMsg("Microphone permission denied or unavailable in this browser.");
    }
  };

  const openMatter = async (id: string) => {
    try {
      const r = await fetch(`${API_BASE_URL}/api/matters/${id}`);
      if (!r.ok) return;
      const d = await r.json();
      const rep: ReportResponse = d.report;
      setReport(rep);
      setActiveLang(rep.response_language || "en-IN");
      setMessages([
        {
          id: `a-${id}`,
          role: "assistant",
          content: rep.case_summary,
          language_code: rep.response_language || "en-IN",
          live_sources: rep.live_sources,
        },
      ]);
    } catch {
      // ignore
    }
  };

  const handleCitationSelect = (c: CitationItem) => {
    setSelectedSource({
      title: c.source,
      section: c.article_or_section,
      year: c.year,
      court: c.court,
      status_note: c.status_note,
      page: c.page,
      text: c.excerpt,
      verified: c.verified,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <AnimatePresence>{showIntro && <IntroOverlay onFinish={() => setShowIntro(false)} />}</AnimatePresence>

      {/* Clean Header */}
      <header className="bg-[#0F2444] text-white border-b border-[#D4A017]/30 no-print">
        <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <NyayaLogo size={42} />
            <div>
              <h1 className="font-serif text-xl font-bold tracking-wide text-[#D4A017]">NYAYA AI</h1>
              <p className="text-[11px] text-slate-300">AI that cites its sources. Lawyers who make the call.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Dual-Tab Mode Switcher */}
            <div className="flex items-center gap-1 rounded-lg bg-[#08152b] p-1 border border-[#D4A017]/30">
              <button
                type="button"
                onClick={() => setAppTab("citizen")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  appTab === "citizen" ? "bg-[#D4A017] text-[#08152b]" : "text-slate-300 hover:text-white"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Citizen Legal Help
              </button>
              <button
                type="button"
                onClick={() => setAppTab("simulator")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  appTab === "simulator" ? "bg-[#D4A017] text-[#08152b]" : "text-slate-300 hover:text-white"
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                Nyaya Counsel Simulator
              </button>
              <button
                type="button"
                onClick={() => setAppTab("audit")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  appTab === "audit" ? "bg-[#D4A017] text-[#08152b]" : "text-slate-300 hover:text-white"
                }`}
              >
                <FileSearch className="h-3.5 w-3.5" />
                SME Contract Audit
              </button>
            </div>

            {appTab === "citizen" && (
              <button
                type="button"
                onClick={() => setKioskMode((k) => !k)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  kioskMode
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : "border-slate-500 text-slate-200 hover:border-[#D4A017]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                {kioskMode ? "Kiosk Mode: ON" : "Legal-Aid Kiosk Mode"}
              </button>
            )}

            {appTab === "citizen" && report && (
              <button
                type="button"
                onClick={resetCase}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A017]/50 px-3 py-1.5 text-xs font-medium text-[#D4A017] hover:bg-[#17335e] transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Case
              </button>
            )}
            {appTab === "citizen" && (
              <div className="flex items-center gap-1 rounded-lg bg-[#08152b] p-1">
                {(["Citizen", "Advocate", "Law Student/Researcher"] as UserMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setUserMode(m)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      userMode === m ? "bg-[#D4A017] text-[#08152b]" : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Always-Visible Legal Disclaimer Banner */}
      <div className="bg-[#fdf6df] border-b border-[#D4A017]/40 px-4 py-2 text-xs text-[#0F2444]">
        <div className="max-w-[1440px] mx-auto flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#D4A017] shrink-0" />
          <span>
            <strong>Informational support only.</strong> Not legal advice or a court decision. Lawyer review
            recommended for high-stakes matters.
          </span>
        </div>
      </div>

      {appTab === "simulator" ? (
        <div className="flex-1 w-full">
          <CounselSimulator />
        </div>
      ) : appTab === "audit" ? (
        <div className="flex-1 w-full">
          <ContractAudit />
        </div>
      ) : kioskMode ? (
        /* Vernacular Legal-Aid Kiosk Mode (CSC / NGO / Law College Clinics) */
        <div className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
          <div className="rounded-2xl bg-[#0F2444] text-white p-6 border-2 border-[#D4A017] shadow-md text-center space-y-3 no-print">
            <h2 className="font-serif text-2xl font-bold text-[#D4A017]">
              CSC / Law College Legal-Aid Kiosk (TE • HI • EN)
            </h2>
            <p className="text-sm text-slate-200">
              Speak your problem in Telugu, Hindi, or English — get instant guidance and 1-click printable complaint
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => toggleRecording("initial")}
                disabled={loading || voiceLoading}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl px-8 py-5 text-lg font-bold transition shadow-lg ${
                  recordingTarget === "initial"
                    ? "bg-rose-600 text-white animate-pulse"
                    : "bg-[#D4A017] text-[#08152b] hover:bg-[#e5b83b]"
                }`}
              >
                {voiceLoading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : recordingTarget === "initial" ? (
                  <Square className="h-6 w-6" />
                ) : (
                  <Mic className="h-6 w-6" />
                )}
                {voiceLoading
                  ? "Processing..."
                  : recordingTarget === "initial"
                  ? "STOP & ANALYZE"
                  : "TAP TO SPEAK (తెలుగు / हिंदी / EN)"}
              </button>

              {report && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-white bg-white/10 px-6 py-5 text-base font-bold text-white hover:bg-white/20"
                >
                  <Printer className="h-5 w-5" />
                  1-Click Print Complaint
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 no-print">
              {errorMsg}
            </div>
          )}

          {report && <ReportView report={report} onSelectCitation={handleCitationSelect} />}
        </div>
      ) : (
        <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Rail: Saved Cases */}
        <aside className="lg:col-span-3 space-y-4 no-print">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center gap-2 mb-2.5">
              <History className="h-4 w-4 text-[#D4A017]" />
              <h2 className="font-serif text-sm font-bold text-[#0F2444]">Saved Cases</h2>
            </div>
            {matters.length === 0 ? (
              <p className="text-xs text-slate-500">Analyzed cases appear here.</p>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {matters.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => openMatter(m.id)}
                    className="w-full text-left rounded-lg border border-slate-200 p-2 hover:border-[#D4A017] hover:bg-slate-50 transition"
                  >
                    <p className="text-xs font-medium text-[#0F2444] line-clamp-2">{m.title}</p>
                    <span className="mt-1 inline-block text-[10px] text-slate-500">
                      {m.user_mode} • {m.track}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Workspace */}
        <main className="lg:col-span-6 space-y-4">
          <>
              {/* Initial Case Input (shown when no report yet, or collapsible) */}
              {!report && (
                <form
                  onSubmit={handleGenerate}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 no-print"
                >
                  <label htmlFor="legal-problem" className="block font-serif text-base font-bold text-[#0F2444]">
                    Describe Any Indian Legal Situation ({userMode} Mode)
                  </label>
                  <textarea
                    id="legal-problem"
                    rows={4}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Type or speak in Telugu, Hindi, or English (e.g., bike theft, wrong no-parking challan, hospital negligence, defective phone, property dispute)..."
                    className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#0F2444] focus:outline-none"
                  />

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleRecording("initial")}
                      disabled={loading || voiceLoading}
                      className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                        recordingTarget === "initial"
                          ? "border-rose-600 bg-rose-600 text-white animate-pulse"
                          : "border-[#0F2444] bg-white text-[#0F2444] hover:bg-slate-100"
                      } disabled:opacity-60`}
                    >
                      {voiceLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : recordingTarget === "initial" ? (
                        <Square className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4 text-[#D4A017]" />
                      )}
                      {voiceLoading
                        ? "Processing Voice..."
                        : recordingTarget === "initial"
                        ? "Stop & Analyze"
                        : "Speak Query (TE / HI / EN)"}
                    </button>

                    <button
                      type="submit"
                      disabled={loading || voiceLoading}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F2444] px-5 py-2.5 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60 transition"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {loading ? "Analyzing & Verifying..." : "Analyze Case"}
                    </button>
                  </div>
                </form>
              )}

              {errorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 no-print">
                  {errorMsg}
                </div>
              )}

              {/* Live 5-Step Agent Progress Timeline */}
              {loading && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {AGENT_STAGES.map((st, idx) => {
                      const activeIdx = AGENT_STAGES.findIndex((s) => s.key === currentStage);
                      const isDone = idx < activeIdx;
                      const isCurrent = idx === activeIdx;
                      return (
                        <div key={st.key} className="flex-1 text-center">
                          <div
                            className={`mx-auto h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold ${
                              isDone
                                ? "bg-emerald-600 text-white"
                                : isCurrent
                                ? "bg-[#0F2444] text-[#D4A017] ring-2 ring-[#D4A017]"
                                : "bg-slate-200 text-slate-500"
                            }`}
                          >
                            {isDone ? "✓" : idx + 1}
                          </div>
                          <p className="mt-1 text-[11px] font-medium text-slate-700">{st.label}</p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-center text-xs text-slate-600">{stageMessage}</p>
                </div>
              )}

              {/* Structured Legal Report */}
              {report && <ReportView report={report} onSelectCitation={handleCitationSelect} />}

              {/* Multi-Turn Follow-Up Chat Thread & Persistent Input */}
              {report && (
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 no-print">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#D4A017]" />
                      <h3 className="font-serif text-sm font-bold text-[#0F2444]">
                        Follow-Up Case Consultation ({activeLang})
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500">Ask follow-up doubts by text or voice</span>
                  </div>

                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-3 text-sm ${
                          m.role === "user"
                            ? "bg-[#0F2444] text-white ml-8"
                            : "bg-slate-50 border border-slate-200 text-slate-900 mr-4"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="whitespace-pre-wrap leading-relaxed text-xs sm:text-sm">
                            {renderSafeText(m.content)}
                          </p>
                          {m.role === "assistant" && (
                            <button
                              type="button"
                              onClick={() => handleSpeakTurn(m)}
                              title={playingTurnId === m.id ? "Stop audio" : "Play audio aloud"}
                              className={`shrink-0 rounded-full p-1.5 border transition ${
                                playingTurnId === m.id
                                  ? "border-rose-500 bg-rose-50 text-rose-700"
                                  : "border-slate-300 bg-white text-slate-600 hover:border-[#D4A017] hover:text-[#0F2444]"
                              }`}
                            >
                              {playingTurnId === m.id ? (
                                <Square className="h-3.5 w-3.5" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        {m.role === "assistant" && m.live_sources && m.live_sources.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {m.live_sources.slice(0, 3).map((ls, idx) => (
                              <a
                                key={idx}
                                href={ls.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-2 py-0.5 text-[10px] text-[#0F2444] hover:border-[#D4A017]"
                              >
                                <span className="truncate max-w-[160px]">{ls.domain}</span>
                                <ExternalLink className="h-2.5 w-2.5 text-[#D4A017]" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleFollowUpSubmit} className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleRecording("followup")}
                      disabled={followUpLoading || voiceLoading}
                      title="Ask follow-up by voice"
                      className={`shrink-0 rounded-lg border p-2.5 transition ${
                        recordingTarget === "followup"
                          ? "border-rose-600 bg-rose-600 text-white animate-pulse"
                          : "border-slate-300 bg-white text-[#0F2444] hover:bg-slate-100"
                      } disabled:opacity-60`}
                    >
                      {voiceLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : recordingTarget === "followup" ? (
                        <Square className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4 text-[#D4A017]" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      placeholder="Ask a follow-up question about this case..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2444] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={followUpLoading || voiceLoading || !followUpInput.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-4 py-2 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60 transition"
                    >
                      {followUpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Ask
                    </button>
                  </form>
                </section>
              )}
            </>
        </main>

        {/* Right Panel: Clickable Sources Viewer */}
        <aside className="lg:col-span-3 no-print">
          <div className="sticky top-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h2 className="font-serif text-sm font-bold text-[#0F2444]">Verified Source Viewer</h2>
              {selectedSource && (
                <button
                  type="button"
                  onClick={() => setSelectedSource(null)}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label="Close source"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {!selectedSource ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Click any verified citation chip in a report—or any item in the Explorers—to read the exact official
                source passage here.
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {selectedSource.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" /> Verified Exact Match
                  </span>
                )}
                <h3 className="text-sm font-bold text-[#0F2444]">{selectedSource.title}</h3>
                <p className="text-xs font-semibold text-[#D4A017]">{selectedSource.section}</p>
                <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5">{selectedSource.court}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">{selectedSource.year}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">Page {selectedSource.page}</span>
                </div>
                <p className="text-[11px] font-medium text-emerald-800 bg-emerald-50/70 rounded px-2 py-1">
                  Status: {selectedSource.status_note}
                </p>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 leading-relaxed max-h-[420px] overflow-y-auto">
                  {selectedSource.text}
                </div>
              </div>
            )}
          </div>
        </aside>
        </div>
      )}
    </div>
  );
}

export default App;
