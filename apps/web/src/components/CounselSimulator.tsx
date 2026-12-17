import React, { useRef, useState } from "react";
import {
  Upload,
  Mic,
  Square,
  Send,
  Swords,
  AlertTriangle,
  Gavel,
  Volume2,
  Loader2,
  RotateCcw,
  CheckCircle2,
  Award,
  Bell,
  RefreshCw,
} from "lucide-react";
import { renderSafeText } from "../utils/renderSafeText";
import { API_BASE_URL } from "../config";

interface SimMessage {
  id: string;
  role: "opposing_counsel" | "lawyer";
  content: string;
  audio_base64?: string;
}

interface Verdict {
  score_out_of_10: number;
  strong_arguments: string[];
  missed_sections_and_fixes: string[];
  overall_remarks: string;
}

interface CitationAlert {
  statute: string;
  status: string;
  note: string;
}

const WATCH_STATUTES = ["BNS Sec 305/318", "BNSS Sec 173", "BSA Sec 63", "NI Act Sec 138", "CPA 2019 Sec 69"];

export const CounselSimulator: React.FC = () => {
  const [caseText, setCaseText] = useState("");
  const [caseFile, setCaseFile] = useState<File | null>(null);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [caseBrief, setCaseBrief] = useState("");
  const [languageCode, setLanguageCode] = useState("en-IN");
  const [caseFlaws, setCaseFlaws] = useState<string[]>([]);
  const [messages, setMessages] = useState<SimMessage[]>([]);
  const [replyInput, setReplyInput] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [selectedStatutes, setSelectedStatutes] = useState<string[]>(["BNS Sec 305/318", "BNSS Sec 173", "BSA Sec 63", "NI Act Sec 138"]);
  const [watchAlerts, setWatchAlerts] = useState<CitationAlert[]>([]);
  const [watchLoading, setWatchLoading] = useState(false);

  // Recording & manual Speaker Play/Stop toggle
  const [recordingFor, setRecordingFor] = useState<"start" | "argue" | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setPlayingId(null);
  };

  const handleSpeakToggle = async (msg: SimMessage) => {
    if (playingId === msg.id) {
      stopAudio();
      return;
    }
    stopAudio();
    try {
      let b64 = msg.audio_base64;
      if (!b64) {
        setPlayingId(msg.id);
        const resp = await fetch(`${API_BASE_URL}/api/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: msg.content, language_code: languageCode }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "TTS failed");
        b64 = data.audio_base64;
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, audio_base64: b64 } : m)));
      }
      if (!b64) {
        stopAudio();
        return;
      }
      setPlayingId(msg.id);
      const audio = new Audio(`data:audio/mpeg;base64,${b64}`);
      audioPlayerRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      audio.play().catch(() => setPlayingId(null));
    } catch (err: unknown) {
      stopAudio();
      setErrorMsg(err instanceof Error ? err.message : "Audio playback failed.");
    }
  };

  const resetSimulator = () => {
    stopAudio();
    setStarted(false);
    setCaseText("");
    setCaseFile(null);
    setCaseBrief("");
    setCaseFlaws([]);
    setMessages([]);
    setReplyInput("");
    setVerdict(null);
    setErrorMsg(null);
  };

  const startSimulation = async (audioBlob?: Blob) => {
    if (!caseText.trim() && !caseFile && !audioBlob) {
      setErrorMsg("Please upload a case file, speak, or type your case brief.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("case_text", caseText.trim());
      if (caseFile) fd.append("case_file", caseFile);
      if (audioBlob) fd.append("audio_file", audioBlob, "recording.webm");

      const resp = await fetch(`${API_BASE_URL}/api/counsel-simulator/start`, { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Failed to start simulator");

      setCaseBrief(data.case_brief || caseText);
      setLanguageCode(data.language_code || "en-IN");
      setCaseFlaws(Array.isArray(data.case_flaws) ? data.case_flaws : []);
      setMessages([
        {
          id: `opp-${Date.now()}`,
          role: "opposing_counsel",
          content: data.opposing_counsel_opening,
        },
      ]);
      setStarted(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start courtroom simulator.");
    } finally {
      setLoading(false);
    }
  };

  const submitArgument = async (action: "argue" | "judge_verdict", audioBlob?: Blob) => {
    if (action === "argue" && !replyInput.trim() && !audioBlob) return;
    setErrorMsg(null);
    setLoading(true);

    const pendingLawyerText = replyInput.trim();
    if (action === "argue" && pendingLawyerText && !audioBlob) {
      setMessages((prev) => [...prev, { id: `law-${Date.now()}`, role: "lawyer", content: pendingLawyerText }]);
      setReplyInput("");
    }

    try {
      const fd = new FormData();
      fd.append("reply_text", pendingLawyerText);
      if (audioBlob) fd.append("audio_file", audioBlob, "recording.webm");
      fd.append(
        "session_history",
        JSON.stringify(messages.map((m) => ({ role: m.role, content: m.content })))
      );
      fd.append("case_brief", caseBrief);
      fd.append("language_code", languageCode);
      fd.append("action", action);

      const resp = await fetch(`${API_BASE_URL}/api/counsel-simulator/argue`, { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Simulator request failed");

      if (data.language_code) setLanguageCode(data.language_code);

      if (data.mode === "judge_verdict") {
        setVerdict({
          score_out_of_10: data.score_out_of_10,
          strong_arguments: data.strong_arguments || [],
          missed_sections_and_fixes: data.missed_sections_and_fixes || [],
          overall_remarks: data.overall_remarks || "",
        });
      } else {
        const newTurns: SimMessage[] = [];
        if (audioBlob && data.transcript) {
          newTurns.push({ id: `law-${Date.now()}`, role: "lawyer", content: data.transcript });
        }
        newTurns.push({
          id: `opp-${Date.now() + 1}`,
          role: "opposing_counsel",
          content: data.reply,
        });
        setMessages((prev) => [...prev, ...newTurns]);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Courtroom step failed.");
    } finally {
      setLoading(false);
    }
  };

  const runCitationWatch = async () => {
    if (!selectedStatutes.length) return;
    setWatchLoading(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/citation-watch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectedStatutes),
      });
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.alerts)) {
        setWatchAlerts(data.alerts);
      }
    } catch {
      // ignore
    } finally {
      setWatchLoading(false);
    }
  };

  const toggleRecording = async (target: "start" | "argue") => {
    if (recordingFor && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingFor(null);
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
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size < 100) return;
        if (target === "start") startSimulation(blob);
        else submitArgument("argue", blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingFor(target);
    } catch {
      setErrorMsg("Microphone permission denied or unavailable.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
      {/* Header Banner */}
      <div className="rounded-xl bg-[#0F2444] text-white p-5 border border-[#D4A017]/40 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#08152b] p-2.5 border border-[#D4A017]/40">
            <Swords className="h-6 w-6 text-[#D4A017]" />
          </div>
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-[#D4A017]">
              Nyaya Counsel Simulator
            </h2>
            <p className="text-xs text-slate-300">
              For Junior Lawyers & Law Students — Case Loophole Scanner & Live Cross-Examination
            </p>
          </div>
        </div>
        {started && (
          <button
            type="button"
            onClick={resetSimulator}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A017]/50 px-3 py-1.5 text-xs font-semibold text-[#D4A017] hover:bg-[#17335e]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Simulation
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Setup Panel */}
      {!started && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div>
            <label className="block font-serif text-base font-bold text-[#0F2444] mb-1">
              1. Upload Case File (PDF / Image) — Optional
            </label>
            <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-4 cursor-pointer hover:border-[#D4A017] hover:bg-slate-50 transition text-sm text-slate-600">
              <Upload className="h-4 w-4 text-[#D4A017]" />
              <span>{caseFile ? `Selected: ${caseFile.name}` : "Click to upload FIR, Plaint, Notice, or Case PDF/Image"}</span>
              <input
                type="file"
                accept=".pdf,.txt,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => setCaseFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label htmlFor="sim-brief" className="block font-serif text-base font-bold text-[#0F2444] mb-1">
              2. Speak or Type Case Brief (English / Telugu / Hindi)
            </label>
            <textarea
              id="sim-brief"
              rows={4}
              value={caseText}
              onChange={(e) => setCaseText(e.target.value)}
              placeholder="Summarize your client's case, facts, and evidence (e.g., my client is defending a medical negligence complaint, or filing a cheque bounce / consumer case)..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#0F2444] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => toggleRecording("start")}
              disabled={loading}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                recordingFor === "start"
                  ? "border-rose-600 bg-rose-600 text-white animate-pulse"
                  : "border-[#0F2444] bg-white text-[#0F2444] hover:bg-slate-100"
              } disabled:opacity-60`}
            >
              {recordingFor === "start" ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#D4A017]" />}
              {recordingFor === "start" ? "Stop & Enter Courtroom" : "Speak Case Brief"}
            </button>

            <button
              type="button"
              onClick={() => startSimulation()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F2444] px-5 py-2.5 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60 transition"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gavel className="h-4 w-4" />}
              {loading ? "Scanning Loopholes..." : "Enter Courtroom & Start Cross-Exam"}
            </button>
          </div>
        </div>
      )}

      {/* Active Courtroom */}
      {started && (
        <div className="space-y-4">
          {/* Case Loopholes & Flaws Detected */}
          <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
              <h3 className="font-serif text-base font-bold text-amber-950">
                Case Loopholes & Flaws Detected ({languageCode})
              </h3>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-amber-950 list-disc list-inside">
              {caseFlaws.map((flaw, i) => (
                <li key={i}>{renderSafeText(flaw)}</li>
              ))}
            </ul>
          </div>

          {/* Live Cross-Examination Chat */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="font-serif text-sm font-bold text-[#0F2444]">
                Live Cross-Examination with Opposing Counsel
              </h3>
              {!verdict && (
                <button
                  type="button"
                  onClick={() => submitArgument("judge_verdict")}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A017] px-3 py-1.5 text-xs font-bold text-[#08152b] hover:bg-[#e5b83b] disabled:opacity-60 transition"
                >
                  <Gavel className="h-3.5 w-3.5" />
                  Conclude & Get Senior Judge Verdict
                </button>
              )}
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg p-3.5 text-sm ${
                    m.role === "lawyer"
                      ? "bg-[#0F2444] text-white ml-8"
                      : "bg-rose-50/60 border border-rose-200 text-slate-900 mr-4"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          m.role === "lawyer" ? "text-[#D4A017]" : "text-rose-800"
                        }`}
                      >
                        {m.role === "lawyer" ? "You (Junior Counsel)" : "Opposing Counsel"}
                      </span>
                      <p className="mt-1 whitespace-pre-wrap text-xs sm:text-sm leading-relaxed">
                        {renderSafeText(m.content)}
                      </p>
                    </div>

                    {m.role === "opposing_counsel" && (
                      <button
                        type="button"
                        onClick={() => handleSpeakToggle(m)}
                        title={playingId === m.id ? "Stop audio" : "Play audio"}
                        className={`shrink-0 rounded-full p-1.5 border transition ${
                          playingId === m.id
                            ? "border-rose-500 bg-rose-100 text-rose-700"
                            : "border-slate-300 bg-white text-slate-600 hover:border-[#D4A017]"
                        }`}
                      >
                        {playingId === m.id ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!verdict && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitArgument("argue");
                }}
                className="flex items-center gap-2 pt-2"
              >
                <button
                  type="button"
                  onClick={() => toggleRecording("argue")}
                  disabled={loading}
                  className={`shrink-0 rounded-lg border p-2.5 transition ${
                    recordingFor === "argue"
                      ? "border-rose-600 bg-rose-600 text-white animate-pulse"
                      : "border-slate-300 bg-white text-[#0F2444] hover:bg-slate-100"
                  } disabled:opacity-60`}
                >
                  {recordingFor === "argue" ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#D4A017]" />}
                </button>
                <input
                  type="text"
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="Present your courtroom rebuttal to Opposing Counsel..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F2444] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !replyInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-4 py-2 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Argue
                </button>
              </form>
            )}
          </div>

          {/* Senior Judge Scorecard */}
          {verdict && (
            <div className="rounded-xl border-2 border-[#D4A017] bg-white p-5 shadow-md space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Award className="h-6 w-6 text-[#D4A017]" />
                  <h3 className="font-serif text-lg font-bold text-[#0F2444]">
                    Senior Indian Judge Verdict & Scorecard
                  </h3>
                </div>
                <span className="rounded-full bg-[#0F2444] px-4 py-1 text-sm font-bold text-[#D4A017]">
                  Score: {verdict.score_out_of_10} / 10
                </span>
              </div>

              <p className="text-sm text-slate-800 leading-relaxed">{renderSafeText(verdict.overall_remarks)}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                  <h4 className="font-serif text-sm font-bold text-emerald-950 flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    Strong Arguments Made
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-emerald-950">
                    {verdict.strong_arguments.map((s, i) => (
                      <li key={i}>{renderSafeText(s)}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
                  <h4 className="font-serif text-sm font-bold text-amber-950 flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    Missed Sections / Precedents & Fixes
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-amber-950">
                    {verdict.missed_sections_and_fixes.map((m, i) => (
                      <li key={i}>{renderSafeText(m)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Statute & Precedent Citation Watch Monitor */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#D4A017]" />
            <h3 className="font-serif text-sm font-bold text-[#0F2444]">
              Citation Watch (Live Statute & Precedent Alert Monitor)
            </h3>
          </div>
          <button
            type="button"
            onClick={runCitationWatch}
            disabled={watchLoading || !selectedStatutes.length}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-3 py-1.5 text-xs font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${watchLoading ? "animate-spin" : ""}`} />
            {watchLoading ? "Checking Currency..." : "Verify Live Currency"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WATCH_STATUTES.map((st) => {
            const active = selectedStatutes.includes(st);
            return (
              <button
                key={st}
                type="button"
                onClick={() =>
                  setSelectedStatutes((prev) =>
                    prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
                  )
                }
                className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
                  active
                    ? "bg-[#fdf6df] border-[#D4A017] text-[#0F2444]"
                    : "bg-slate-50 border-slate-300 text-slate-500"
                }`}
              >
                {active ? "✓ " : "+ "}
                {st}
              </button>
            );
          })}
        </div>

        {watchAlerts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {watchAlerts.map((al, i) => (
              <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2444]">{renderSafeText(al.statute)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      al.status.toLowerCase().includes("amended")
                        ? "bg-amber-100 text-amber-800"
                        : al.status.toLowerCase().includes("review")
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {renderSafeText(al.status)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-700">{renderSafeText(al.note)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
