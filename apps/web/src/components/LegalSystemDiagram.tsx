import React, { useState } from "react";
import { Scale, BookOpen, Landmark, Building2, Sparkles } from "lucide-react";

const NODES = [
  {
    id: "constitution",
    label: "Constitution of India",
    sub: "Supreme Law (Part III Rights & Writs)",
    nyayaHelp: "NYAYA AI maps fundamental rights (Art. 21, 32, 226) directly to every matter.",
    icon: BookOpen,
  },
  {
    id: "branches",
    label: "Legislature • Executive • Judiciary",
    sub: "Acts (CPA 2019, BNS 2023) & Enforcement",
    nyayaHelp: "NYAYA AI tracks statutory transitions (IPC 304A → BNS 106) and official rules.",
    icon: Landmark,
  },
  {
    id: "sc",
    label: "Supreme Court of India",
    sub: "Binding Precedents (Art. 141)",
    nyayaHelp: "NYAYA AI retrieves verified SC rulings and checks whether they remain good law.",
    icon: Scale,
  },
  {
    id: "hc_commissions",
    label: "High Courts, District Courts & Consumer Commissions",
    sub: "District / State / NCDRC & Trial Forums",
    nyayaHelp: "NYAYA AI builds your Filing Roadmap (forum, pecuniary limit, limitation & evidence).",
    icon: Building2,
  },
];

export const LegalSystemDiagram: React.FC = () => {
  const [active, setActive] = useState(NODES[0]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#D4A017]" />
          <h3 className="font-serif text-sm font-semibold text-[#0F2444]">
            Where NYAYA AI Fits in the Indian Legal System
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">Click any tier to inspect</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        {NODES.map((node, i) => {
          const Icon = node.icon;
          const isSelected = active.id === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setActive(node)}
              className={`text-left rounded-lg border p-2.5 transition ${
                isSelected
                  ? "border-[#D4A017] bg-[#fdf6df]/60 ring-1 ring-[#D4A017]"
                  : "border-slate-200 bg-slate-50 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2444]">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0F2444] text-[10px] text-[#D4A017]">
                  {i + 1}
                </span>
                <Icon className="h-3.5 w-3.5 text-[#D4A017] shrink-0" />
                <span className="truncate">{node.label}</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 line-clamp-2">{node.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-lg bg-[#0F2444] px-3.5 py-2.5 text-xs text-slate-100 flex items-start gap-2">
        <span className="font-semibold text-[#D4A017] shrink-0">NYAYA Role:</span>
        <span>{active.nyayaHelp}</span>
      </div>
    </div>
  );
};
