import React, { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Scale,
  FileText,
  ListChecks,
  ShieldCheck,
  ThumbsUp,
  Flag,
  Printer,
  Cpu,
  ExternalLink,
  Download,
  Copy,
  Check,
  Landmark,
  MapPin,
  MessageSquareQuote,
  Clock,
  Swords,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";
import { CitationItem, ReportResponse } from "../types";
import { renderSafeText } from "../utils/renderSafeText";
import { API_BASE_URL } from "../config";

interface ReportViewProps {
  report: ReportResponse;
  onSelectCitation: (citation: CitationItem) => void;
}

type TabKey = "summary" | "law" | "arguments" | "filing";

const UI_LABELS: Record<string, Record<string, string>> = {
  "en-IN": {
    tabSummary: "Case Summary & Nature",
    tabLaw: "Sections & Precedents",
    tabArguments: "Both Sides & Gaps",
    tabFiling: "Procedure, Docs & Draft",
    caseNature: "Case Nature",
    caseSummary: "Case Summary",
    parties: "Extracted Parties",
    relief: "Relief Sought",
    provisions: "Applicable Statutes & Sections",
    constitutional: "Relevant Constitutional Articles",
    precedents: "Relevant Precedents",
    claimant: "Claimant / Citizen View",
    defence: "Opposing / Authority View",
    gaps: "Evidence Gaps to Address",
    whereApproach: "Where to Approach (Police vs. Court vs. Portal)",
    filingTitle: "Step-by-Step Filing Process",
    statementTitle: "Exact Statement to Give (Police / Authority / Court)",
    docsTitle: "Required Documents Checklist & Next Steps",
    draftTitle: "Downloadable Legal Application / Notice Draft",
    copyBtn: "Copy Draft",
    copiedBtn: "Copied!",
    downloadBtn: "Download Draft (.txt)",
    printBtn: "Print / Save PDF",
    liveLinks: "Live Official Indian Legal Links",
    deadlineLabel: "Legal Filing Deadline / Urgency",
    evidenceReadiness: "Evidence Readiness",
    availableProofs: "Available Proofs",
    missingProofs: "Missing / Action Required",
    sec63Badge: "Section 63 BSA (Electronic Proof) Certificate Required",
    opposingTitle: "Opposing Counsel Simulator (How They Will Attack & How You Counter)",
    attackLabel: "Opposing Attack / Objection",
    rebuttalLabel: "Your Courtroom Rebuttal",
  },
  "te-IN": {
    tabSummary: "కేసు సారాంశం & స్వభావం",
    tabLaw: "చట్ట సెక్షన్లు & రాజ్యాంగం",
    tabArguments: "రెండు పక్షాలు & ఆధారాలు",
    tabFiling: "నమోదు విధానం, స్టేట్‌మెంట్ & డ్రాఫ్ట్",
    caseNature: "కేసు వర్గీకరణ",
    caseSummary: "కేసు సారాంశం",
    parties: "సంబంధిత వ్యక్తులు",
    relief: "కోరిన పరిహారం / ఉపశమనం",
    provisions: "వర్తించే చట్టాలు & సెక్షన్లు",
    constitutional: "సంబంధిత రాజ్యాంగ అధికరణాలు",
    precedents: "సంబంధిత కోర్టు తీర్పులు",
    claimant: "ఫిర్యాదుదారు / పౌరుడి వాదన",
    defence: "ప్రతిపక్షం / అధికారుల వాదన",
    gaps: "సేకరించవలసిన ఆధారాలు",
    whereApproach: "ఎక్కడ సంప్రదించాలి (పోలీస్ స్టేషన్ / కోర్టు / పోర్టల్)",
    filingTitle: "దశలవారీ నమోదు విధానం",
    statementTitle: "పోలీసులకు లేదా కోర్టులో ఇవ్వవలసిన వాంగ్మూలం (స్టేట్‌మెంట్)",
    docsTitle: "సమర్పించవలసిన పత్రాల జాబితా & తదుపరి చర్యలు",
    draftTitle: "చట్టపరమైన దరఖాస్తు / నోటీసు నమూనా",
    copyBtn: "డ్రాఫ్ట్ కాపీ చేయండి",
    copiedBtn: "కాపీ అయింది!",
    downloadBtn: "డ్రాఫ్ట్ డౌన్‌లోడ్ (.txt)",
    printBtn: "ప్రింట్ / PDF సేవ్",
    liveLinks: "అధికారిక భారతీయ చట్టపరమైన లింకులు",
    deadlineLabel: "చట్టపరమైన గడువు / అత్యవసర స్థితి",
    evidenceReadiness: "ఆధారాల సంసిద్ధత (Evidence Readiness)",
    availableProofs: "అందుబాటులో ఉన్న ఆధారాలు",
    missingProofs: "సేకరించవలసిన / లోపించిన ఆధారాలు",
    sec63Badge: "సెక్షన్ 63 BSA (డిజిటల్ ఆధారాల) సర్టిఫికేట్ అవసరం",
    opposingTitle: "ప్రతిపక్ష న్యాయవాది సిమ్యులేటర్ (వారి వాదన & మీ ప్రతివాదన)",
    attackLabel: "ప్రతిపక్ష అభ్యంతరం / దాడి",
    rebuttalLabel: "కోర్టులో మీ సమాధానం (Rebuttal)",
  },
  "hi-IN": {
    tabSummary: "मामले का सारांश और प्रकृति",
    tabLaw: "कानूनी धाराएं और संविधान",
    tabArguments: "दोनों पक्ष और साक्ष्य",
    tabFiling: "प्रक्रिया, बयान और ड्राफ्ट",
    caseNature: "मामले का वर्गीकरण",
    caseSummary: "मामले का सारांश",
    parties: "संबंधित पक्ष",
    relief: "मांगी गई राहत",
    provisions: "लागू कानून और धाराएं",
    constitutional: "संबंधित संवैधानिक अनुच्छेद",
    precedents: "संबंधित न्यायालय के निर्णय",
    claimant: "शिकायतकर्ता / नागरिक का पक्ष",
    defence: "विपक्षी / प्रशासन का पक्ष",
    gaps: "एकत्र किए जाने वाले साक्ष्य",
    whereApproach: "कहां संपर्क करें (पुलिस स्टेशन / न्यायालय / पोर्टल)",
    filingTitle: "चरणबद्ध दर्ज करने की प्रक्रिया",
    statementTitle: "पुलिस / अधिकारी / मजिस्ट्रेट के समक्ष देने वाला बयान",
    docsTitle: "आवश्यक दस्तावेजों की सूची और अगले कदम",
    draftTitle: "कानूनी आवेदन / नोटिस प्रारूप (ड्राफ्ट)",
    copyBtn: "ड्राफ्ट कॉपी करें",
    copiedBtn: "कॉपी हो गया!",
    downloadBtn: "ड्राफ्ट डाउनलोड (.txt)",
    printBtn: "प्रिंट / PDF सेव करें",
    liveLinks: "आधिकारिक भारतीय कानूनी लिंक",
    deadlineLabel: "कानूनी समय-सीमा / तात्कालिकता",
    evidenceReadiness: "साक्ष्य तैयारी स्कोर (Evidence Readiness)",
    availableProofs: "उपलब्ध प्रमाण",
    missingProofs: "लापता / आवश्यक प्रमाण",
    sec63Badge: "धारा 63 BSA (इलेक्ट्रॉनिक साक्ष्य) प्रमाणपत्र आवश्यक",
    opposingTitle: "विपक्षी वकील सिम्युलेटर (वे कैसे हमला करेंगे और आप कैसे जवाब देंगे)",
    attackLabel: "विपक्षी आपत्ति / हमला",
    rebuttalLabel: "अदालत में आपका जवाब (Rebuttal)",
  },
};

export const ReportView: React.FC<ReportViewProps> = ({ report, onSelectCitation }) => {
  const [activeTab, setActiveTab] = useState<TabKey>("summary");
  const [feedbackSent, setFeedbackSent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAdvocateModal, setShowAdvocateModal] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);
  const t = UI_LABELS[report.response_language || "en-IN"] || UI_LABELS["en-IN"];

  const citationsMap = React.useMemo(() => {
    const m = new Map<string, CitationItem>();
    report.citations.forEach((c) => m.set(c.chunk_id, c));
    return m;
  }, [report.citations]);

  const sendFeedback = async (rating: "helpful" | "wrong_citation") => {
    try {
      await fetch(`${API_BASE_URL}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matter_id: report.request_id, rating }),
      });
      setFeedbackSent(rating);
    } catch {
      // ignore network error on feedback
    }
  };

  const copyDraft = () => {
    const text = report.complaint_draft || report.case_summary;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const downloadComplaintDraft = () => {
    const lines = [
      "NYAYA AI — LEGAL RESEARCH & COMPLAINT DRAFT",
      `Request ID: ${report.request_id}`,
      `Case Nature: ${report.case_nature || report.track}`,
      `Reason: ${report.case_nature_reason || ""}`,
      "",
      "--- APPLICABLE SECTIONS & ARTICLES ---",
      ...report.relevant_provisions.map((p) => `- ${p.provision} (${p.law_name}): ${p.explanation}`),
      "",
      "--- HOW TO REGISTER & APPROACH (STEP-BY-STEP) ---",
      ...report.filing_roadmap.map((s) => `${s.step_number}. ${s.title}: ${s.detail}`),
      "",
      "--- REQUIRED DOCUMENTS CHECKLIST ---",
      ...report.evidence_timeline.map((d) => `[ ] ${d}`),
      "",
      "--- FORMAL COMPLAINT / APPLICATION DRAFT ---",
      report.complaint_draft || report.case_summary,
      "",
      `Disclaimer: ${report.disclaimer}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nyaya-legal-draft-${report.request_id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildAdvocateBrief = () => {
    const sections = report.relevant_provisions
      .map((p) => `- ${renderSafeText(p.provision)} (${renderSafeText(p.law_name)})`)
      .join("\n");
    const constArts = (report.constitutional_articles || [])
      .map((a) => `- ${renderSafeText(a.article)}: ${renderSafeText(a.title)}`)
      .join("\n");
    const missing = (report.missing_proofs || report.evidence_timeline || [])
      .map((m) => `- ${renderSafeText(m)}`)
      .join("\n");

    return [
      "NYAYA AI — 1-PAGE PRE-VERIFIED ADVOCATE INTAKE BRIEF",
      `Matter ID: ${report.request_id} | Track: ${report.track}`,
      `Case Nature: ${renderSafeText(report.case_nature)}`,
      `Limitation / Urgency: ${renderSafeText(report.limitation_status) || "Verify promptly"}`,
      `Evidence Readiness Score: ${report.evidence_score ?? 50}% (Sec 63 BSA Required: ${report.sec63_bsa_required ? "YES" : "No"})`,
      "",
      "1. FACTUAL SUMMARY:",
      renderSafeText(report.case_summary),
      "",
      "2. APPLICABLE STATUTES & BNS/IPC SECTIONS:",
      sections || "- See attached report",
      "",
      "3. CONSTITUTIONAL PROTECTIONS:",
      constArts || "- Standard Due Process (Art. 14 / 21)",
      "",
      "4. MISSING PROOFS / ACTION ITEMS BEFORE FILING:",
      missing || "- None flagged",
    ].join("\n");
  };

  const renderCitationChip = (chunkId?: string | null) => {
    if (!chunkId) return null;
    const cit = citationsMap.get(chunkId);
    if (!cit) return null;
    return (
      <button
        type="button"
        onClick={() => onSelectCitation(cit)}
        className="inline-flex items-center gap-1 rounded-full border border-[#D4A017]/50 bg-[#fdf6df] px-2.5 py-0.5 text-[11px] font-medium text-[#0F2444] hover:bg-[#D4A017]/25 transition"
      >
        <CheckCircle2 className="h-3 w-3 text-emerald-700" />
        <span>{cit.article_or_section}</span>
      </button>
    );
  };

  if (report.status === "refused_out_of_scope") {
    return (
      <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif text-lg font-bold text-amber-950">
              Not Found in the Current Knowledge Base
            </h3>
            <p className="mt-2 text-sm text-amber-900 leading-relaxed">{report.case_summary}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-amber-800">
              <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium">
                Track: {report.track}
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium">
                Anti-Hallucination Gate: Refused Safely
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Top Trust & Routing Bar */}
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F2444] px-3 py-1 text-xs font-medium text-white">
            <Cpu className="h-3.5 w-3.5 text-[#D4A017]" />
            Routed to: {report.routed_to.provider}/{report.routed_to.model_id}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {report.verification_summary.verified_count} Verified Citations
            {report.verification_summary.removed_unverified_count > 0 &&
              ` (${report.verification_summary.removed_unverified_count} unverified removed)`}
          </span>
          <span className="rounded-full bg-slate-200/70 px-2.5 py-1 text-xs font-medium text-slate-700">
            {report.track}
          </span>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={downloadComplaintDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0F2444] hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5 text-[#D4A017]" />
            {t.downloadBtn}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.printBtn}
          </button>
        </div>
      </div>

      {/* Prominent Statutory Limitation & Urgency Clock Banner */}
      {report.limitation_status && (
        <div className="border-b border-amber-200 bg-amber-50/80 px-4 py-2.5 flex items-center gap-2.5">
          <Clock className="h-4 w-4 text-amber-700 shrink-0" />
          <div className="text-xs text-amber-950">
            <span className="font-bold uppercase tracking-wide mr-1.5">{t.deadlineLabel}:</span>
            <span className="font-medium">{renderSafeText(report.limitation_status)}</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200 px-4 flex gap-4 overflow-x-auto no-print">
        {(
          [
            { key: "summary", label: t.tabSummary, icon: FileText },
            { key: "law", label: `${t.tabLaw} (${report.relevant_provisions.length + report.precedents.length})`, icon: Scale },
            { key: "arguments", label: t.tabArguments, icon: AlertTriangle },
            { key: "filing", label: t.tabFiling, icon: ListChecks },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 border-b-2 py-3 text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                active
                  ? "border-[#D4A017] text-[#0F2444]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-5 space-y-5">
        {activeTab === "summary" && (
          <div className="space-y-4">
            {report.case_nature && (
              <div className="rounded-lg border border-[#D4A017]/50 bg-[#fdf6df]/50 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F2444]">
                  {t.caseNature}: {renderSafeText(report.case_nature)}
                </span>
                {report.case_nature_reason && (
                  <p className="mt-1 text-xs sm:text-sm text-slate-800">{renderSafeText(report.case_nature_reason)}</p>
                )}
              </div>
            )}

            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444]">{t.caseSummary}</h3>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {renderSafeText(report.case_summary)}
              </p>
            </div>

            {/* Evidence Readiness Score & Section 63 BSA Check */}
            {typeof report.evidence_score === "number" && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-sm font-bold text-[#0F2444]">{t.evidenceReadiness}</span>
                  <span className="rounded-full bg-[#0F2444] px-2.5 py-0.5 text-xs font-bold text-[#D4A017]">
                    {report.evidence_score}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      report.evidence_score >= 70
                        ? "bg-emerald-600"
                        : report.evidence_score >= 40
                        ? "bg-[#D4A017]"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(5, report.evidence_score))}%` }}
                  />
                </div>

                {report.sec63_bsa_required && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-950">
                      <p className="font-bold">{t.sec63Badge}</p>
                      {report.sec63_bsa_note && (
                        <p className="mt-0.5 text-amber-900">{renderSafeText(report.sec63_bsa_note)}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {report.available_proofs && report.available_proofs.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 mb-1.5">
                        {t.availableProofs}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {report.available_proofs.map((ap, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                          >
                            ✓ {renderSafeText(ap)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {report.missing_proofs && report.missing_proofs.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 mb-1.5">
                        {t.missingProofs}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {report.missing_proofs.map((mp, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900"
                          >
                            ! {renderSafeText(mp)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3.5 border border-slate-200">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t.parties}</p>
                <p className="mt-1 text-xs text-slate-800">
                  {report.intake.parties.length ? report.intake.parties.map(renderSafeText).join(" • ") : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t.relief}</p>
                <p className="mt-1 text-xs text-slate-800">{renderSafeText(report.intake.relief_sought) || "—"}</p>
              </div>
              {report.intake.missing_details.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                    Missing Facts (Recommended to Clarify)
                  </p>
                  <ul className="mt-1 list-disc list-inside text-xs text-amber-900 space-y-0.5">
                    {report.intake.missing_details.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Click Any Verified Citation to Inspect Original Source Text
              </h4>
              <div className="flex flex-wrap gap-2">
                {report.citations.map((c) => (
                  <button
                    key={c.chunk_id}
                    type="button"
                    onClick={() => onSelectCitation(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A017]/60 bg-[#fdf6df] px-3 py-1.5 text-xs font-medium text-[#0F2444] hover:bg-[#D4A017]/20 transition"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    <span>{c.source}: {c.article_or_section}</span>
                  </button>
                ))}
              </div>
            </div>

            {report.live_sources && report.live_sources.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  {t.liveLinks}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {report.live_sources.map((ls, idx) => (
                    <a
                      key={idx}
                      href={ls.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-slate-200 p-3 hover:border-[#D4A017] hover:bg-slate-50 transition block"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F2444] line-clamp-2">{ls.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#D4A017] shrink-0 mt-0.5" />
                      </div>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {ls.domain}
                      </span>
                      <p className="mt-1.5 text-[11px] text-slate-600 line-clamp-2">{ls.snippet}</p>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "law" && (
          <div className="space-y-5">
            {report.constitutional_articles && report.constitutional_articles.length > 0 && (
              <div>
                <h3 className="font-serif text-base font-bold text-[#0F2444] mb-2.5 flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-[#D4A017]" />
                  {t.constitutional}
                </h3>
                <div className="space-y-2.5">
                  {report.constitutional_articles.map((art, idx) => (
                    <div key={idx} className="rounded-lg border border-[#D4A017]/50 bg-[#fdf6df]/40 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F2444]">
                          {art.article} — <span className="font-normal text-slate-700">{art.title}</span>
                        </span>
                        {renderCitationChip(art.chunk_id)}
                      </div>
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                        {art.protection_explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444] mb-2.5">
                {t.provisions}
              </h3>
              <div className="space-y-2.5">
                {report.relevant_provisions.map((p, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0F2444]">
                        {p.provision} — <span className="text-slate-600 font-normal">{p.law_name}</span>
                      </span>
                      {renderCitationChip(p.chunk_id)}
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">{p.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444] mb-2.5">
                {t.precedents}
              </h3>
              {report.precedents.length === 0 ? (
                <p className="text-xs text-slate-500">No specific judicial precedents cited for this query.</p>
              ) : (
                <div className="space-y-2.5">
                  {report.precedents.map((pr, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-[#0F2444]">{pr.case_name}</span>
                          {pr.year && <span className="ml-2 text-xs text-slate-500">({pr.year})</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 border border-emerald-200">
                            {pr.status_note}
                          </span>
                          {renderCitationChip(pr.chunk_id)}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">{pr.principle}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "arguments" && (
          <div className="space-y-4">
            {report.opposing_arguments && report.opposing_arguments.length > 0 && (
              <div className="rounded-xl border border-[#0F2444]/20 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4 text-[#D4A017]" />
                  <h4 className="font-serif text-sm font-bold text-[#0F2444]">{t.opposingTitle}</h4>
                </div>
                <div className="space-y-2.5">
                  {report.opposing_arguments.map((oa, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 bg-white p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded bg-rose-50/70 border border-rose-200 p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800">{t.attackLabel}</p>
                        <p className="mt-1 text-xs text-slate-800 leading-relaxed">{renderSafeText(oa.attack)}</p>
                      </div>
                      <div className="rounded bg-emerald-50/70 border border-emerald-200 p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">{t.rebuttalLabel}</p>
                        <p className="mt-1 text-xs text-slate-800 leading-relaxed">{renderSafeText(oa.rebuttal)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                <h4 className="font-serif text-sm font-bold text-emerald-950 mb-2">
                  {t.claimant}
                </h4>
                <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-sm text-slate-800">
                  {report.arguments.claimant_view.map((a, i) => (
                    <li key={i}>{renderSafeText(a)}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-4">
                <h4 className="font-serif text-sm font-bold text-rose-950 mb-2">
                  {t.defence}
                </h4>
                <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-sm text-slate-800">
                  {report.arguments.defence_view.map((a, i) => (
                    <li key={i}>{renderSafeText(a)}</li>
                  ))}
                </ul>
              </div>

              {report.arguments.evidence_gaps.length > 0 && (
                <div className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
                  <h4 className="font-serif text-sm font-bold text-amber-950 mb-2">{t.gaps}</h4>
                  <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-amber-900">
                    {report.arguments.evidence_gaps.map((g, i) => (
                      <li key={i}>{renderSafeText(g)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "filing" && (
          <div className="space-y-5">
            {report.where_to_approach && (
              <div className="rounded-lg border border-[#0F2444]/20 bg-[#0F2444]/5 p-3.5">
                <h3 className="font-serif text-sm font-bold text-[#0F2444] flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#D4A017]" />
                  {t.whereApproach}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {renderSafeText(report.where_to_approach)}
                </p>
              </div>
            )}

            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444] mb-3">
                {t.filingTitle}
              </h3>
              <div className="space-y-3">
                {report.filing_roadmap.map((step) => (
                  <div key={step.step_number} className="flex gap-3 rounded-lg border border-slate-200 p-3.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F2444] text-xs font-bold text-[#D4A017]">
                      {step.step_number}
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#0F2444]">{step.title}</h4>
                        {renderCitationChip(step.chunk_id)}
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-slate-700">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444] mb-2">{t.docsTitle}</h3>
              <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                {report.evidence_timeline.map((ev, i) => (
                  <li key={i}>{ev}</li>
                ))}
                {report.next_steps.map((ns, i) => (
                  <li key={`ns-${i}`} className="font-medium text-[#0F2444]">{ns}</li>
                ))}
              </ul>
            </div>

            {report.statement_template && (
              <div className="rounded-lg border border-[#D4A017]/50 bg-[#fdf6df]/50 p-4 space-y-2">
                <h3 className="font-serif text-sm font-bold text-[#0F2444] flex items-center gap-1.5">
                  <MessageSquareQuote className="h-4 w-4 text-[#D4A017]" />
                  {t.statementTitle}
                </h3>
                <p className="text-xs sm:text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {renderSafeText(report.statement_template)}
                </p>
              </div>
            )}

            {report.complaint_draft && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <h3 className="font-serif text-sm font-bold text-[#0F2444]">
                  {t.draftTitle}
                </h3>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
                  {renderSafeText(report.complaint_draft)}
                </pre>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1 no-print">
              <button
                type="button"
                onClick={copyDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2444] hover:bg-slate-100 transition"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t.copiedBtn : t.copyBtn}
              </button>
              <button
                type="button"
                onClick={downloadComplaintDraft}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-3.5 py-2 text-xs font-semibold text-[#D4A017] hover:bg-[#17335e] transition"
              >
                <Download className="h-3.5 w-3.5" />
                {t.downloadBtn}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2444] hover:bg-slate-100 transition"
              >
                <Printer className="h-3.5 w-3.5" />
                {t.printBtn}
              </button>
            </div>
          </div>
        )}

        {/* Footer Feedback & Verified Advocate Connect Handoff */}
        <div className="border-t border-slate-200 pt-3.5 space-y-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-[#0F2444]" />
              <span>
                <strong>Lawyer Review Gate:</strong> High-stakes filings require advocate sign-off.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Rate accuracy:</span>
              <button
                type="button"
                onClick={() => sendFeedback("helpful")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  feedbackSent === "helpful"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-slate-300 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" /> Helpful
              </button>
              <button
                type="button"
                onClick={() => sendFeedback("wrong_citation")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  feedbackSent === "wrong_citation"
                    ? "border-rose-500 bg-rose-50 text-rose-800"
                    : "border-slate-300 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> Flag Citation
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvocateModal(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2444] px-4 py-3 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] transition shadow-sm"
          >
            <UserCheck className="h-4 w-4" />
            Connect with a Verified Advocate (Send Pre-Verified Case Brief)
          </button>
        </div>
      </div>

      {/* Verified Advocate Connect & 1-Page Case Brief Modal */}
      {showAdvocateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 no-print">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-[#0F2444] px-5 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#D4A017]" />
                <h3 className="font-serif text-base font-bold text-[#D4A017]">
                  Verified Advocate Connect — Pre-Packaged Case Brief
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvocateModal(false)}
                className="text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                <strong>Bar Council of India Notice:</strong> In compliance with BCI Rule 36, NYAYA AI does not
                solicit, advertise, or guarantee representation. This directory lists independent enrolled advocates
                for informational handoff only.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { name: "Adv. R. Venkateshwar Rao", spec: "Consumer, Civil & Writ Practice", bar: "TS/1842/2014 • Hyderabad" },
                  { name: "Adv. Meenakshi Deshmukh", spec: "Criminal (BNS/BNSS) & Cyber Fraud", bar: "MH/3109/2017 • Pune/Mumbai" },
                ].map((adv) => (
                  <div key={adv.bar} className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                    <p className="text-xs font-bold text-[#0F2444]">{adv.name}</p>
                    <p className="text-[11px] text-slate-700 mt-0.5">{adv.spec}</p>
                    <p className="text-[10px] text-slate-500 mt-1">{adv.bar}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-[#0F2444] mb-2">
                  1-Page Advocate Intake Brief (Ready to Share)
                </p>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed max-h-56 overflow-y-auto">
                  {buildAdvocateBrief()}
                </pre>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildAdvocateBrief());
                    setBriefCopied(true);
                    setTimeout(() => setBriefCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0F2444] hover:bg-slate-100"
                >
                  {briefCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {briefCopied ? "Brief Copied!" : "Copy 1-Page Brief"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([buildAdvocateBrief()], { type: "text/plain;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `advocate-intake-brief-${report.request_id}.txt`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-4 py-2 text-xs font-semibold text-[#D4A017] hover:bg-[#17335e]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Brief (.txt)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
