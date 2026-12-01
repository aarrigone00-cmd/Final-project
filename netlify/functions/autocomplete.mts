// POST /api/autocomplete  {type, text} -> {results:[{id,label,sublabel?}]}
// Upstream mapping: docs/decisions/002 section 2.
import { ok, readJsonBody, toErrorResponse } from "./_lib/http.ts";
import { validateAutocomplete } from "./_lib/validation.ts";
import { usaspending } from "./_lib/usaspending.ts";
import type { AutocompleteResult, SearchType } from "./_lib/types.ts";

const MAX_RESULTS = 10;

const PATHS: Record<SearchType, string> = {
  agency: "/api/v2/autocomplete/awarding_agency/",
  recipient: "/api/v2/autocomplete/recipient/",
  naics: "/api/v2/autocomplete/naics/",
};

function dedupe(items: AutocompleteResult[]): AutocompleteResult[] {
  const seen = new Set<string>();
  return items.filter((it) => (seen.has(it.id) ? false : (seen.add(it.id), true))).slice(0, MAX_RESULTS);
}

function mapResults(type: SearchType, rows: any[]): AutocompleteResult[] {
  const out: AutocompleteResult[] = [];
  for (const r of rows) {
    if (type === "agency") {
      const name = r?.toptier_agency?.name;
      if (typeof name !== "string" || !name) continue;
      const abbr = r.toptier_agency.abbreviation;
      out.push(abbr ? { id: name, label: name, sublabel: abbr } : { id: name, label: name });
    } else if (type === "recipient") {
      const name = r?.recipient_name;
      if (typeof name !== "string" || !name) continue;
      out.push(r.uei ? { id: name, label: name, sublabel: `UEI ${r.uei}` } : { id: name, label: name });
    } else {
      if (r?.year_retired != null || typeof r?.naics !== "string") continue;
      out.push({ id: r.naics, label: `${r.naics} – ${r.naics_description ?? ""}`.trim() });
    }
  }
  return dedupe(out);
}

export default async (req: Request): Promise<Response> => {
  try {
    const { type, text } = validateAutocomplete(await readJsonBody(req));
    if (text.length < 2) return ok({ results: [] });
    // Built from validated fields only.
    const data = await usaspending<{ results?: any[] }>(PATHS[type], { search_text: text, limit: MAX_RESULTS });
    return ok({ results: mapResults(type, Array.isArray(data?.results) ? data.results : []) });
  } catch (err) {
    return toErrorResponse(err);
  }
};

export const config = { path: "/api/autocomplete" };
