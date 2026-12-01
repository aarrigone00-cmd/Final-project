import { HttpError } from "./http.ts";
import type { AutocompleteRequest, SearchRequest, SearchType } from "./types.ts";

const TYPES: readonly SearchType[] = ["agency", "recipient", "naics"];
export const MIN_FY = 2008; // USAspending search data starts 2007-10-01 (FY2008)
export const MAX_FY = 2026;
const MAX_TEXT = 100;
const MAX_VALUE = 200;

function readType(raw: unknown): SearchType {
  if (typeof raw !== "string" || !TYPES.includes(raw as SearchType)) {
    throw new HttpError(400, "Please choose to search by agency, company or industry (NAICS).");
  }
  return raw as SearchType;
}

export function validateAutocomplete(body: Record<string, unknown>): AutocompleteRequest {
  const type = readType(body.type);
  if (typeof body.text !== "string") {
    throw new HttpError(400, "Please type something to search for.");
  }
  const text = body.text.trim().replace(/\s+/g, " ");
  if (text.length > MAX_TEXT) {
    throw new HttpError(400, `Search text is too long. Please use ${MAX_TEXT} characters or fewer.`);
  }
  return { type, text };
}

export function validateSearch(body: Record<string, unknown>): SearchRequest {
  const type = readType(body.type);
  if (typeof body.value !== "string" || body.value.trim() === "") {
    throw new HttpError(400, "Please pick an item from the suggestions list before searching.");
  }
  const value = body.value.trim();
  if (value.length > MAX_VALUE) {
    throw new HttpError(400, "That search value is too long.");
  }
  if (type === "naics" && !/^\d{2,6}$/.test(value)) {
    throw new HttpError(400, "An industry (NAICS) code should be 2 to 6 digits.");
  }
  const label = typeof body.label === "string" ? body.label.trim().slice(0, MAX_VALUE) : value;
  const fy = typeof body.fy === "string" && /^\d{4}$/.test(body.fy) ? Number(body.fy) : body.fy;
  if (typeof fy !== "number" || !Number.isInteger(fy) || fy < MIN_FY || fy > MAX_FY) {
    throw new HttpError(400, `Please choose a fiscal year between FY${MIN_FY} and FY${MAX_FY}.`);
  }
  return { type, value, label, fy };
}
