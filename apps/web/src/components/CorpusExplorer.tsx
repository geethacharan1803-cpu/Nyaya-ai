import React, { useEffect, useState } from "react";
import { Search, BookOpen, Scale } from "lucide-react";
import { CorpusItem } from "../types";
import { API_BASE_URL } from "../config";

interface CorpusExplorerProps {
  mode: "constitution" | "judgment";
  onSelectSource: (item: CorpusItem) => void;
}

export const CorpusExplorer: React.FC<CorpusExplorerProps> = ({ mode, onSelectSource }) => {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<CorpusItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ doc_type: mode, limit: "40" });
    if (query.trim()) params.set("search", query.trim());

    fetch(`${API_BASE_URL}/api/corpus/browse?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [mode, query]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          {mode === "constitution" ? (
            <BookOpen className="h-5 w-5 text-[#D4A017]" />
          ) : (
            <Scale className="h-5 w-5 text-[#D4A017]" />
          )}
          <h2 className="font-serif text-lg font-bold text-[#0F2444]">
            {mode === "constitution" ? "Constitution of India Explorer" : "Landmark Case-Law Explorer"}
          </h2>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === "constitution" ? "Search Article 21, health, writ..." : "Search Jacob Mathew, Shantha..."}
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-[#0F2444] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-8 text-center">Loading corpus...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">No matching entries found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {items.map((item) => (
            <button
              key={item.chunk_id}
              type="button"
              onClick={() => onSelectSource(item)}
              className="text-left rounded-lg border border-slate-200 p-3 hover:border-[#D4A017] hover:bg-slate-50 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F2444]">{item.article_or_section}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {item.year}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-700">{item.title}</p>
              <p className="mt-1.5 text-xs text-slate-500 line-clamp-3">{item.text}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
