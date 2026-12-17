import React, { useState } from "react";
import { Upload, FileSearch, AlertTriangle, ShieldCheck, Download, Loader2, CheckCircle2 } from "lucide-react";
import { renderSafeText } from "../utils/renderSafeText";
import { API_BASE_URL } from "../config";

interface RedFlagClause {
  clause_title: string;
  issue: string;
  suggested_edit: string;
}

interface ContractAuditResult {
  request_id: string;
  risk_score: number;
  risk_rating: string;
  summary: string;
  red_flag_clauses: RedFlagClause[];
  missing_protections: string[];
  model_used: string;
  disclaimer: string;
}

export const ContractAudit: React.FC = () => {
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [contractText, setContractText] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ContractAuditResult | null>(null);

  const runAudit = async () => {
    if (!contractFile && !contractText.trim()) {
      setErrorMsg("Please upload a contract/legal notice PDF or paste its text.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("contract_text", contractText.trim());
      if (contractFile) fd.append("contract_file", contractFile);

      const resp = await fetch(`${API_BASE_URL}/api/contract-audit`, { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "Contract audit failed");
      setResult(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to audit contract.");
    } finally {
      setLoading(false);
    }
  };

  const downloadRedlinedSummary = () => {
    if (!result) return;
    const lines = [
      "NYAYA AI — SME CONTRACT & LEGAL NOTICE RISK AUDIT",
      `Audit ID: ${result.request_id} | Risk Score: ${result.risk_score}/100 (${result.risk_rating})`,
      "",
      "EXECUTIVE SUMMARY:",
      renderSafeText(result.summary),
      "",
      "RED FLAG CLAUSES & SUGGESTED PROTECTIVE EDITS:",
      ...result.red_flag_clauses.map(
        (rf, i) =>
          `${i + 1}. ${renderSafeText(rf.clause_title)}\n   Issue: ${renderSafeText(rf.issue)}\n   Suggested Edit: ${renderSafeText(rf.suggested_edit)}`
      ),
      "",
      "MISSING INDIAN LEGAL PROTECTIONS:",
      ...result.missing_protections.map((m) => `- ${renderSafeText(m)}`),
      "",
      `Disclaimer: ${result.disclaimer}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nyaya-contract-audit-${result.request_id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
      <div className="rounded-xl bg-[#0F2444] text-white p-5 border border-[#D4A017]/40 shadow-sm flex items-center gap-3">
        <div className="rounded-lg bg-[#08152b] p-2.5 border border-[#D4A017]/40">
          <FileSearch className="h-6 w-6 text-[#D4A017]" />
        </div>
        <div>
          <h2 className="font-serif text-lg sm:text-xl font-bold text-[#D4A017]">
            SME Contract & Legal Notice Risk Auditor
          </h2>
          <p className="text-xs text-slate-300">
            Instant B2B risk scoring, one-sided clause detection & Indian legal protection checks
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-5 cursor-pointer hover:border-[#D4A017] hover:bg-slate-50 transition text-sm text-slate-600">
          <Upload className="h-5 w-5 text-[#D4A017]" />
          <span>{contractFile ? `Selected: ${contractFile.name}` : "Upload Contract, Vendor Agreement, or Legal Notice (PDF / TXT / Image)"}</span>
          <input
            type="file"
            accept=".pdf,.txt,.png,.jpg,.jpeg"
            className="hidden"
            onChange={(e) => setContractFile(e.target.files?.[0] || null)}
          />
        </label>

        <textarea
          rows={4}
          value={contractText}
          onChange={(e) => setContractText(e.target.value)}
          placeholder="Or paste contract clauses / legal notice text here..."
          className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#0F2444] focus:outline-none"
        />

        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={runAudit}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F2444] px-5 py-2.5 text-sm font-semibold text-[#D4A017] hover:bg-[#17335e] disabled:opacity-60 transition"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSearch className="h-4 w-4" />}
            {loading ? "Auditing Clauses..." : "Run SME Risk Audit"}
          </button>
        </div>
      </div>

      {result && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-serif text-base font-bold text-[#0F2444]">
                Contract Risk Score: {result.risk_score} / 100
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{renderSafeText(result.summary)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  result.risk_rating === "High"
                    ? "bg-rose-100 text-rose-800 border border-rose-200"
                    : result.risk_rating === "Medium"
                    ? "bg-amber-100 text-amber-800 border border-amber-200"
                    : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                }`}
              >
                {result.risk_rating} Risk
              </span>
              <button
                type="button"
                onClick={downloadRedlinedSummary}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2444] px-3.5 py-2 text-xs font-semibold text-[#D4A017] hover:bg-[#17335e]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Redlined Summary
              </button>
            </div>
          </div>

          {/* Risk Meter */}
          <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                result.risk_score >= 70 ? "bg-rose-600" : result.risk_score >= 40 ? "bg-[#D4A017]" : "bg-emerald-600"
              }`}
              style={{ width: `${Math.min(100, Math.max(5, result.risk_score))}%` }}
            />
          </div>

          {/* Red Flag Clauses */}
          <div className="space-y-2.5">
            <h4 className="font-serif text-sm font-bold text-[#0F2444] flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              Red Flag Clauses & Protective Edits
            </h4>
            {result.red_flag_clauses.map((rf, idx) => (
              <div key={idx} className="rounded-lg border border-rose-200 bg-rose-50/40 p-3.5 space-y-1.5">
                <p className="text-xs font-bold text-rose-950">{renderSafeText(rf.clause_title)}</p>
                <p className="text-xs text-slate-800">
                  <strong>Risk:</strong> {renderSafeText(rf.issue)}
                </p>
                <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded p-2">
                  <strong>Suggested Protective Edit:</strong> {renderSafeText(rf.suggested_edit)}
                </p>
              </div>
            ))}
          </div>

          {/* Missing Protections */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
            <h4 className="font-serif text-sm font-bold text-amber-950 flex items-center gap-1.5 mb-2">
              <ShieldCheck className="h-4 w-4 text-amber-700" />
              Missing Indian Legal Protections
            </h4>
            <ul className="space-y-1 text-xs text-amber-950">
              {result.missing_protections.map((mp, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>{renderSafeText(mp)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
