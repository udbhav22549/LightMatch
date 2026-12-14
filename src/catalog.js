import { original, candidates } from "./downlights.js";
export { original, candidates, category } from "./downlights.js";

export function parseOpening(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  return value.length <= 12 && /^\d+(?:\.\d+)?$/.test(value) && Number(value) > 0
    ? Number(value) : null;
}

export function fit(product, opening) {
  if (!Number.isFinite(opening) || opening <= 0 || product.cutout == null) return { kind: "unknown", label: "Fit unverified" };
  const difference = product.cutout - opening;
  if (!difference) return { kind: "match", label: "Cutout match" };
  const distance = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 10 }).format(Math.abs(difference));
  return { kind: "different", label: `${distance} mm ${difference > 0 ? "larger" : "smaller"}` };
}

export const storageKey = "downlight-shortlist:v1";

export function readShortlist() {
  try {
    const record = JSON.parse(localStorage.getItem(storageKey));
    const product = candidates.find(({ id }) => id === record?.candidateId);
    if (record?.version === 1 && record.originalId === original.id && Number.isFinite(record.opening)
        && record.opening > 0 && product && fit(product, record.opening).kind === "match") return record;
  } catch {
    // A blocked store or malformed snapshot starts with an empty shortlist.
  }
  return null;
}
