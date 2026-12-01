// Minimal copy of the app API contract (source of truth: src/lib/types.ts, docs/decisions/001).
// If the contract changes, change 001 first, then src/lib/types.ts, then this file.

export type SearchType = "agency" | "recipient" | "naics";

export interface AutocompleteRequest {
  type: SearchType;
  text: string;
}

export interface AutocompleteResult {
  id: string;
  label: string;
  sublabel?: string;
}

export interface AutocompleteResponse {
  results: AutocompleteResult[];
}

export interface SearchRequest {
  type: SearchType;
  value: string;
  label: string;
  fy: number;
}

export interface SearchSummary {
  totalObligated: number;
  awardCount: number;
  averageAward: number;
}

export interface YearAmount {
  fy: number;
  amount: number;
}

export interface TopItem {
  name: string;
  amount: number;
}

export interface Award {
  id: string;
  /** null when USAspending has no generated_internal_id (no link out). */
  internalId: string | null;
  recipient: string;
  agency: string;
  amount: number;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  naicsCode: string | null;
  naicsDescription: string | null;
}

export interface SearchResponse {
  summary: SearchSummary;
  byYear: YearAmount[];
  top: { kind: "recipient" | "agency"; items: TopItem[] };
  awards: Award[];
  /** Date the USAspending data was last updated, YYYY-MM-DD. */
  asOf: string;
}

export interface ErrorResponse {
  error: string;
}
