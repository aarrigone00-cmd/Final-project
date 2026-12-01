// Calls to api.usaspending.gov (public, no API key).
// When USASPENDING_MOCK=1 the matching file in netlify/functions/_fixtures/ is returned instead.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { HttpError } from "./http.ts";

const BASE_URL = "https://api.usaspending.gov";
// Netlify synchronous functions stop at 10s by default; finish first with a friendly error.
export const UPSTREAM_TIMEOUT_MS = 9_000;

// Upstream path -> fixture file used in mock mode.
const FIXTURES: Record<string, string> = {
  "/api/v2/autocomplete/awarding_agency/": "autocomplete_awarding_agency.json",
  "/api/v2/autocomplete/recipient/": "autocomplete_recipient.json",
  "/api/v2/autocomplete/naics/": "autocomplete_naics.json",
  "/api/v2/search/spending_over_time/": "spending_over_time.json",
  "/api/v2/search/spending_by_award_count/": "spending_by_award_count.json",
  "/api/v2/search/spending_by_category/recipient/": "spending_by_category_recipient.json",
  "/api/v2/search/spending_by_category/awarding_agency/": "spending_by_category_awarding_agency.json",
  "/api/v2/search/spending_by_award/": "spending_by_award.json",
};
// No fixture was captured for last_updated; stub per docs/decisions/002 section 3.6.
const MOCK_STUBS: Record<string, unknown> = {
  "/api/v2/awards/last_updated/": { last_updated: "11/28/2026" },
};

export function isMock(): boolean {
  return process.env.USASPENDING_MOCK === "1";
}

async function readFixture(path: string): Promise<unknown> {
  if (path in MOCK_STUBS) return structuredClone(MOCK_STUBS[path]);
  const file = FIXTURES[path];
  if (!file) throw new Error(`No mock fixture for ${path}`);
  // Mock mode is for local use only (netlify dev / scripts run from the project root).
  // Override the folder with USASPENDING_FIXTURES_DIR if running from elsewhere.
  const dir = process.env.USASPENDING_FIXTURES_DIR ?? join(process.cwd(), "netlify", "functions", "_fixtures");
  return JSON.parse(await readFile(join(dir, file), "utf8"));
}

/**
 * Call a USAspending endpoint. `body` must be built by our code from validated input,
 * never copied from the browser request. Throws HttpError with a plain-language message.
 */
export async function usaspending<T = any>(path: string, body?: unknown): Promise<T> {
  if (isMock()) return (await readFixture(path)) as T;

  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    console.error(`USAspending ${path} failed:`, err);
    throw new HttpError(
      timedOut ? 504 : 502,
      timedOut
        ? "USAspending.gov is taking too long to answer. Please try again in a moment."
        : "We couldn't reach USAspending.gov. Please try again in a moment.",
    );
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`USAspending ${path} returned ${res.status}: ${detail.slice(0, 500)}`);
    throw new HttpError(502, "USAspending.gov couldn't answer this search right now. Please try again in a moment.");
  }
  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new HttpError(502, "USAspending.gov sent back data we couldn't read. Please try again in a moment.");
  }
  if (Array.isArray(data?.messages) && data.messages.length) {
    console.log(`USAspending ${path} messages:`, data.messages);
  }
  return data as T;
}
