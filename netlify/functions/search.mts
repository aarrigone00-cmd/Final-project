// POST /api/search  {type, value, label, fy} -> {summary, byYear, top, awards, asOf}
// Upstream mapping: docs/decisions/002 section 3. Definitions: docs/design/content.md.
import { ok, readJsonBody, toErrorResponse } from "./_lib/http.ts";
import { validateSearch } from "./_lib/validation.ts";
import { usaspending } from "./_lib/usaspending.ts";
import { chartYears, fyRange, fySpan, type TimePeriod } from "./_lib/fiscal.ts";
import type { Award, SearchRequest, SearchResponse, SearchType, TopItem, YearAmount } from "./_lib/types.ts";

const CONTRACT_TYPES = ["A", "B", "C", "D"];
const AWARD_FIELDS = [
  "Award ID", "Recipient Name", "Award Amount", "Awarding Agency",
  "Start Date", "End Date", "Description", "generated_internal_id", "NAICS",
];

/** The one search filter for this type (002 section 1.3). */
function searchFilter(type: SearchType, value: string): Record<string, unknown> {
  switch (type) {
    case "agency":
      return { agencies: [{ type: "awarding", tier: "toptier", name: value }] };
    case "recipient":
      return { recipient_search_text: [value] };
    case "naics":
      return { naics_codes: { require: [value] } };
  }
}

function filters(s: SearchRequest, period: TimePeriod) {
  return { time_period: [period], award_type_codes: CONTRACT_TYPES, ...searchFilter(s.type, s.value) };
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

/** Upstream "NAICS" is {code, description} (002 section 3); tolerate a bare string or missing value. */
function naicsOf(v: unknown): { naicsCode: string | null; naicsDescription: string | null } {
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const code = typeof o.code === "number" ? String(o.code) : strOrNull(o.code);
    return { naicsCode: code, naicsDescription: strOrNull(o.description) };
  }
  if (typeof v === "number") return { naicsCode: String(v), naicsDescription: null };
  return { naicsCode: strOrNull(v), naicsDescription: null };
}

/** "11/28/2026" -> "2026-11-28"; otherwise today's date. */
function toIsoDate(lastUpdated: unknown): string {
  const m = typeof lastUpdated === "string" ? lastUpdated.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) : null;
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  if (typeof lastUpdated === "string" && /^\d{4}-\d{2}-\d{2}/.test(lastUpdated)) return lastUpdated.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

export default async (req: Request): Promise<Response> => {
  try {
    const s = validateSearch(await readJsonBody(req));
    const years = chartYears(s.fy);
    const thisYear = filters(s, fyRange(s.fy));
    const topKind = s.type === "recipient" ? "agency" : "recipient";
    const topPath = topKind === "agency"
      ? "/api/v2/search/spending_by_category/awarding_agency/"
      : "/api/v2/search/spending_by_category/recipient/";

    // All upstream requests are built here from validated input; nothing from the browser is forwarded.
    const [overTime, count, category, awardsRes, lastUpdated] = await Promise.all([
      usaspending<any>("/api/v2/search/spending_over_time/", {
        group: "fiscal_year",
        spending_level: "transactions",
        filters: filters(s, fySpan(years[0], s.fy)),
      }),
      usaspending<any>("/api/v2/search/spending_by_award_count/", {
        spending_level: "awards",
        filters: thisYear,
      }),
      usaspending<any>(topPath, { filters: thisYear, spending_level: "transactions", limit: 10, page: 1 }),
      usaspending<any>("/api/v2/search/spending_by_award/", {
        filters: thisYear,
        fields: AWARD_FIELDS,
        sort: "Award Amount",
        order: "desc",
        limit: 25,
        page: 1,
        spending_level: "awards",
      }),
      // Optional: a failure here must not fail the search.
      usaspending<any>("/api/v2/awards/last_updated/").catch(() => null),
    ]);

    // byYear: every year in the window, oldest first, missing years = 0.
    const amountByYear = new Map<number, number>();
    for (const r of Array.isArray(overTime?.results) ? overTime.results : []) {
      const fy = Number(r?.time_period?.fiscal_year);
      if (Number.isInteger(fy)) amountByYear.set(fy, num(r.aggregated_amount));
    }
    const byYear: YearAmount[] = years.map((fy) => ({ fy, amount: amountByYear.get(fy) ?? 0 }));

    const totalObligated = amountByYear.get(s.fy) ?? 0;
    const awardCount = num(count?.results?.contracts);
    const averageAward = awardCount > 0 ? totalObligated / awardCount : 0;

    const topItems: TopItem[] = (Array.isArray(category?.results) ? category.results : [])
      .slice(0, 10)
      .map((r: any) => ({ name: strOrNull(r?.name) ?? "Unknown", amount: num(r?.amount) }));

    const awards: Award[] = (Array.isArray(awardsRes?.results) ? awardsRes.results : [])
      .slice(0, 25)
      .map((r: any) => ({
        id: strOrNull(r?.["Award ID"]) ?? "Unknown",
        internalId: strOrNull(r?.generated_internal_id),
        recipient: strOrNull(r?.["Recipient Name"]) ?? "Unknown",
        agency: strOrNull(r?.["Awarding Agency"]) ?? "Unknown",
        amount: num(r?.["Award Amount"]),
        startDate: strOrNull(r?.["Start Date"]),
        endDate: strOrNull(r?.["End Date"]),
        description: strOrNull(r?.["Description"]),
        ...naicsOf(r?.["NAICS"]),
      }));

    const body: SearchResponse = {
      summary: { totalObligated, awardCount, averageAward },
      byYear,
      top: { kind: topKind, items: topItems },
      awards,
      asOf: toIsoDate(lastUpdated?.last_updated),
    };
    return ok(body);
  } catch (err) {
    return toErrorResponse(err);
  }
};

export const config = { path: "/api/search" };
