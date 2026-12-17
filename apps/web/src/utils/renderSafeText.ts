/** Strict text normalization helper to prevent [object Object] anywhere in React UI. */

export function renderSafeText(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) {
    return val.map((item) => renderSafeText(item)).filter(Boolean).join("\n");
  }
  if (typeof val === "object") {
    return Object.entries(val as Record<string, unknown>)
      .map(([k, v]) => {
        const textVal = renderSafeText(v);
        if (!textVal) return "";
        const label = k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        return `${label}: ${textVal}`;
      })
      .filter(Boolean)
      .join("\n");
  }
  return String(val);
}
