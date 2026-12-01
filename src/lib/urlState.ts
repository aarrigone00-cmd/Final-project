import type { SearchType } from "./types";

export const FY_OPTIONS = [2021, 2022, 2023, 2024, 2025, 2026] as const;
export const DEFAULT_FY = 2025;
export const IN_PROGRESS_FY = 2026;

export interface Selection {
  type: SearchType;
  value: string;
  label: string;
}

export interface UrlState {
  type: SearchType;
  selection: Selection | null;
  fy: number;
}

// The URL says "company" (friendlier in shared links); the API says "recipient".
const TO_URL: Record<SearchType, string> = { agency: "agency", recipient: "company", naics: "naics" };
const FROM_URL: Record<string, SearchType> = {
  agency: "agency",
  company: "recipient",
  recipient: "recipient",
  naics: "naics",
};

export function readUrl(search = window.location.search): UrlState {
  const p = new URLSearchParams(search);
  const fyRaw = Number(p.get("fy"));
  const fy = (FY_OPTIONS as readonly number[]).includes(fyRaw) ? fyRaw : DEFAULT_FY;
  const type: SearchType | undefined = FROM_URL[p.get("type") ?? ""];
  // `value`/`label` per the brief; `id`/`name` accepted as aliases (Juno's spec).
  const value = (p.get("value") ?? p.get("id") ?? "").trim();
  const label = (p.get("label") ?? p.get("name") ?? value).trim();
  if (!type || !value) return { type: type ?? "agency", selection: null, fy };
  return { type, selection: { type, value, label }, fy };
}

export function buildUrl(selection: Selection | null, fy: number, type: SearchType): string {
  const p = new URLSearchParams();
  if (selection) {
    p.set("type", TO_URL[selection.type]);
    p.set("value", selection.value);
    p.set("label", selection.label);
    p.set("fy", String(fy));
  } else {
    if (type !== "agency") p.set("type", TO_URL[type]);
    if (fy !== DEFAULT_FY) p.set("fy", String(fy));
  }
  const qs = p.toString();
  return window.location.pathname + (qs ? `?${qs}` : "");
}
