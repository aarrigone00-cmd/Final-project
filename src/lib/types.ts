// App API contract — source of truth (docs/decisions/001-architecture.md).
// Nova keeps a minimal copy in netlify/functions/_lib/types.ts. Change here first.

export type SearchType = "agency" | "recipient" | "naics";

/** POST /api/autocomplete — request */
export interface AutocompleteRequest {
  type: SearchType;
  text: string;
}

export interface AutocompleteResult {
  id: string;
  label: string;
  sublabel?: string;
}

/** POST /api/autocomplete — response */
export interface AutocompleteResponse {
  results: AutocompleteResult[];
}

/** POST /api/search — request (`value` = the `id` chosen from autocomplete) */
export interface SearchRequest {
  type: SearchType;
  value: string;
  label: string;
  fy: number;
}

export interface Summary {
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

export interface TopBreakdown {
  /** "recipient" when searching by agency or NAICS, "agency" when searching by recipient */
  kind: "recipient" | "agency";
  items: TopItem[]; // up to 10
}

export interface Award {
  id: string; // PIID shown to users
  internalId: string | null; // link: https://www.usaspending.gov/award/<internalId>; null = no link
  recipient: string;
  agency: string;
  naicsCode: string | null; // e.g. "541512"
  naicsDescription: string | null; // e.g. "Computer Systems Design Services"
  amount: number;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
}

/** POST /api/search — response */
export interface SearchResponse {
  summary: Summary;
  byYear: YearAmount[];
  top: TopBreakdown;
  awards: Award[]; // up to 25
  asOf: string;
}

/** Error body for any 4xx/5xx: shown to the user as-is. */
export interface ApiErrorBody {
  error: string;
}
