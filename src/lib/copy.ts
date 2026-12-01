// All user-facing wording from Grant's docs/design/content.md (Grant wins on wording).
import type { SearchType } from "./types";
import type { Selection } from "./urlState";
import { fyLabel } from "./format";

export const APP_NAME = "Contract Lens";
export const TAGLINE =
  "See who the federal government contracts with, for how much, and for what — by agency, company or industry.";
export const FOOTER =
  "Data: USAspending.gov (U.S. Department of the Treasury), contracts only. Amounts are obligations by federal fiscal year (Oct 1 – Sep 30). Agency-reported data may be delayed or revised. This is an unofficial prototype, not a government site.";

export const SEARCH_BY = {
  label: "Search by",
  tip: "Pick one way to search. You can search by the agency that awarded the contracts, the company that received them, or the industry code of the work.",
};

export const TYPE_OPTIONS: { type: SearchType; label: string }[] = [
  { type: "agency", label: "Agency" },
  { type: "recipient", label: "Company" },
  { type: "naics", label: "Industry (NAICS)" },
];

export const FIELD: Record<SearchType, { label: string; tip: string; placeholder: string; noun: string }> = {
  agency: {
    label: "Agency",
    tip: "The department or agency that signed the contract. Its sub-agencies are included (e.g. Army is included in Department of Defense). This is the agency that awarded the contract, which is not always the agency whose budget paid for it.",
    placeholder: "Search agencies, e.g. Veterans Affairs",
    noun: "Agency",
  },
  recipient: {
    label: "Company / organization",
    tip: "The business or organization that received the contract, as registered in SAM.gov. Large companies may report under several names or subsidiaries; results cover the name you picked.",
    placeholder: "Search companies, e.g. Booz Allen",
    noun: "Company",
  },
  naics: {
    label: "Industry (NAICS)",
    tip: "The North American Industry Classification System code the contracting officer assigned to the work. Each contract has one NAICS code.",
    placeholder: "Search by code or words, e.g. 541512 or computer systems",
    noun: "Industry (NAICS)",
  },
};

/** C6 — helper under the company search box */
export const C6 = "Large companies may appear under several names or subsidiaries. Results cover the name you select.";

export const FY_FIELD = {
  label: "Fiscal year",
  tip: "The federal fiscal year runs October 1 to September 30. FY2025 = Oct 1, 2024 – Sep 30, 2025.",
  inProgressSuffix: "still being reported",
  defaultNote: "FY2025 is the most recent fully reported fiscal year.",
};

export const FIGURES = {
  total: {
    label: (fy: number) => `Amount committed, ${fyLabel(fy)}`,
    tip: "The total the government legally committed to pay on these contracts during this fiscal year (net of any reductions). Money may be paid out later. This is not the lifetime value of the contracts.",
  },
  count: {
    label: (fy: number) => `Contracts with activity, ${fyLabel(fy)}`,
    tip: "How many separate contracts had a new award or a change (modification) during this fiscal year. A multi-year contract counts once per year it has activity.",
  },
  average: {
    label: (fy: number) => `Average committed per contract, ${fyLabel(fy)}`,
    tip: "Amount committed this year divided by the number of contracts with activity this year. This is not the average contract size: a few large contracts can pull it up, and small modifications pull it down.",
  },
};

export const C1 =
  "Contracts only. Amounts are obligations (money committed), not payments. Data is reported by agencies and may be corrected later.";
export const C2 =
  "FY2026 is still being reported. Agencies report contracts with a delay, and Department of Defense contract data is delayed an extra 90 days, so these totals will grow.";
export const C3 = "Department of Defense contract data is published 90 days late, so recent months are incomplete.";
export const C4 =
  "A negative amount means the government reduced or cancelled money it had previously committed (a de-obligation), which happens during contract changes or closeout.";
export const C5 =
  "'Total committed (all years)' covers each contract's full history, so it will not add up to this year's total above. Figures may differ slightly from USAspending.gov due to data update timing.";
export const C7 = (search: string, fy: number) =>
  `No contracts found for ${search} in ${fyLabel(fy)}. Try another fiscal year or check the spelling.`;

export const CHART = {
  title: "Amount committed by fiscal year",
  stillReporting: "Still being reported",
};

export const TOP = {
  recipient: {
    title: (fy: number) => `Top 10 companies, ${fyLabel(fy)}`,
    tip: "Companies ranked by the amount committed to them this fiscal year under your search.",
    empty: "No companies found for this year.",
  },
  agency: {
    title: (fy: number) => `Top 10 awarding agencies, ${fyLabel(fy)}`,
    tip: "Agencies ranked by the amount they committed to this company this fiscal year.",
    empty: "No agencies found for this year.",
  },
};

export const TABLE = {
  title: (fy: number) => `Top 25 contracts with activity in ${fyLabel(fy)} (ranked by total committed, all years)`,
  cols: {
    id: { label: "Contract ID", tip: "The government's ID number for this contract. Click to see full details on USAspending.gov." },
    recipient: { label: "Company / organization", tip: "The business or organization that received the contract." },
    agency: { label: "Agency that awarded it", tip: "The agency that signed the contract." },
    naics: { label: "Industry (NAICS)", tip: "The industry code assigned to the work." },
    start: { label: "Start date", tip: "When work on the contract began (period of performance start)." },
    end: {
      label: "End date",
      tip: "When work is currently scheduled to end. Can change if options are exercised or the contract is extended.",
    },
    amount: {
      label: "Total committed (all years)",
      tip: "Everything the government has committed on this contract since it started, not just this fiscal year. This is not the contract's ceiling or potential value.",
    },
  },
};

/** §4 example searches. Recipient value must match autocomplete spelling exactly — verify with the live API. */
export const EXAMPLES: (Selection & { chip: string })[] = [
  { type: "agency", value: "Department of Veterans Affairs", label: "Department of Veterans Affairs", chip: "Department of Veterans Affairs" },
  { type: "recipient", value: "BOOZ ALLEN HAMILTON INC.", label: "Booz Allen Hamilton Inc.", chip: "Booz Allen Hamilton Inc." },
  {
    type: "naics",
    value: "541512",
    label: "541512 – Computer Systems Design Services",
    chip: "541512 – Computer Systems Design Services",
  },
];

export const STATES = {
  firstTitle: "Search federal contract spending",
  firstBody:
    "Pick an agency, a company or an industry to see how much was committed on contracts, who received it, and the biggest contracts behind the total.",
  slow: "Still loading — USAspending.gov can be slow for large searches.",
  errorTitle: "We couldn't load data from USAspending.gov",
  errorFallback: "This is usually temporary.",
  retry: "Try again",
  retrying: "Trying again…",
  copy: "Copy link to this search",
  copied: "Copied",
  toastCopied: "Link copied",
  toastFailed: "Couldn't copy. Copy the address bar instead.",
  suggestNone: (t: string) => `No matches for '${t}'. Check the spelling or try a shorter name.`,
  suggestError: "Suggestions unavailable. Try again in a moment.",
};
