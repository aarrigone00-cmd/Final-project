# Content spec — v1 (what the app shows and what every number means)

Owner: Grant (Federal Contracts Expert). Scope: v1 as set by the Orchestrator —
one page, contracts only (award types A, B, C, D), search by ONE of agency /
recipient / NAICS, one fiscal year (FY2021–FY2026).

> **Important note on the default year (read first).** Today is December 2026, so
> FY2026 (Oct 1, 2025 – Sep 30, 2026) has *ended*. It is **not yet fully reported**,
> though: DoD contract data has a 90-day delay, so FY2026 DoD data will not be
> complete until about January 2027. Keeping **FY2025 as the default** is right,
> but the UI must call it "the most recent **fully reported** fiscal year", not
> "the most recent complete" one. FY2026 stays selectable with the
> "still being reported" warning (see §3).

---

## 1. Questions v1 answers

1. **How much did [agency] spend on contracts in FY[X], and with whom?**
   (Agency search: total, count, top 10 companies, biggest contracts.)
2. **How much contract work did [company] win in FY[X], and from which agencies?**
   (Recipient search: total, count, top 10 agencies, biggest contracts.)
3. **How big is the federal market for [industry/NAICS] in FY[X], and who leads it?**
   (NAICS search: total, count, top 10 companies.)
4. **Is it growing or shrinking?** (5-year bar chart for any search.)
5. **What are the biggest individual contracts behind these totals?** (Top 25 table,
   each linked to its usaspending.gov award page for full detail.)

Out of scope for v1 (do not imply we answer it): grants, loans, IDVs as their own
award type, subawards, outlays (money actually paid), set-aside analysis,
funding-agency view, forecasts.

---

## 2. Definitions, labels and tooltips

Rule for the whole app: **every dollar figure must say which fiscal year it covers**,
and the summary figures, chart and top-10 must all use the same filters (same
search, contracts A–D only, awarding agency, same FY).

### Filters

| Item | Exact definition | UI label | Tooltip |
|---|---|---|---|
| Search type | One of: awarding agency (department level), recipient, NAICS code | "Search by" — options "Agency", "Company", "Industry (NAICS)" | "Pick one way to search. You can search by the agency that awarded the contracts, the company that received them, or the industry code of the work." |
| Agency | **Toptier awarding agency** (the department or independent agency, e.g. Department of Defense), not the funding agency. Sub-agencies (e.g. Department of the Army) roll up into their department. | "Agency" | "The department or agency that signed the contract. Its sub-agencies are included (e.g. Army is included in Department of Defense). This is the agency that *awarded* the contract, which is not always the agency whose budget paid for it." |
| Company | **Recipient** as named in USAspending (identified by UEI). Search matches the recipient name chosen from autocomplete. | "Company / organization" | "The business or organization that received the contract, as registered in SAM.gov. Large companies may report under several names or subsidiaries; results cover the name you picked." |
| Industry | **NAICS code** recorded on the contract (6-digit, shown as code + title). | "Industry (NAICS)" | "The North American Industry Classification System code the contracting officer assigned to the work. Each contract has one NAICS code." |
| Fiscal year | **Federal fiscal year**, Oct 1 – Sep 30, named for the year it ends. Totals count **contract actions dated in that FY** (action date). | "Fiscal year" — options shown as "FY2025 (Oct 2024 – Sep 2025)" etc. | "The federal fiscal year runs October 1 to September 30. FY2025 = Oct 1, 2024 – Sep 30, 2025." |

### Summary figures (3)

| Item | Exact definition | UI label | Tooltip |
|---|---|---|---|
| Total obligated | Sum of **obligated amounts on all contract transactions (A–D) with an action date in the selected FY** matching the search. Includes de-obligations (negative amounts), so it is the net amount. | "Amount committed, FY2025" | "The total the government legally committed to pay on these contracts during this fiscal year (net of any reductions). Money may be paid out later. This is not the lifetime value of the contracts." |
| Number of awards | Count of **distinct prime contract awards (A–D) with at least one transaction in the selected FY** matching the search. | "Contracts with activity, FY2025" | "How many separate contracts had a new award or a change (modification) during this fiscal year. A multi-year contract counts once per year it has activity." |
| Average award | **Total obligated ÷ number of awards**, both for the selected FY. If count is 0, show "—". | "Average committed per contract, FY2025" | "Amount committed this year divided by the number of contracts with activity this year. This is not the average contract size: a few large contracts can pull it up, and small modifications pull it down." |

Note for builders: total and count must use identical filters. If the data source
returns a count of awards whose *lifetime* values differ from the FY total, do not
divide lifetime values by the FY count. Ask Grant if in doubt.

### Bar chart

| Item | Definition | UI label / text |
|---|---|---|
| Obligations by FY | Same definition as "Amount committed", for **the selected FY and the 4 before it** (e.g. FY2021–FY2025 when FY2025 is selected; for FY2021, show FY2017–FY2021). Highlight the selected year's bar. | Title: "Amount committed by fiscal year". Y-axis: dollars (abbreviated $1.2B, $340M). Tooltip on bar: "FY2024: $1.23B committed". If FY2026 appears, its bar is marked "Still being reported". |

### Top 10 breakdown

| Item | Definition | UI label | Tooltip |
|---|---|---|---|
| Top recipients (agency or NAICS search) | The 10 recipients with the largest **amount committed in the selected FY** for this search, ranked high to low. | "Top 10 companies, FY2025" | "Companies ranked by the amount committed to them this fiscal year under your search." |
| Top agencies (company search) | The 10 **toptier awarding agencies** with the largest amount committed to this company in the selected FY. | "Top 10 awarding agencies, FY2025" | "Agencies ranked by the amount they committed to this company this fiscal year." |

Show each row's dollar amount and its share of the total ("38% of total").

### Top 25 awards table

The table lists **contracts with activity in the selected FY**, ranked by **award amount
(total committed over the contract's life to date)**. This is a different number from
the FY totals above, and the column header must say so.

| Column | Exact definition | Column header | Tooltip |
|---|---|---|---|
| Award ID | The contract's **PIID** (Procurement Instrument Identifier), linked to the award's page on usaspending.gov. | "Contract ID" | "The government's ID number for this contract. Click to see full details on USAspending.gov." |
| Recipient | Recipient name on the award. | "Company / organization" | "The business or organization that received the contract." |
| Awarding agency | Toptier awarding agency (sub-agency may be shown in smaller text). | "Agency that awarded it" | "The agency that signed the contract." |
| NAICS | NAICS code and title on the award. | "Industry (NAICS)" | "The industry code assigned to the work." |
| Start date | Period of performance start date. | "Start date" | "When work on the contract began (period of performance start)." |
| End date | **Current** period of performance end date (not the potential end date with all options). | "End date" | "When work is currently scheduled to end. Can change if options are exercised or the contract is extended." |
| Award amount | Total obligated on the award across **all fiscal years to date** (sum of all its transactions). | "Total committed (all years)" | "Everything the government has committed on this contract since it started, not just this fiscal year. This is not the contract's ceiling or potential value." |

Table title: "Top 25 contracts with activity in FY2025 (ranked by total committed, all years)".

---

## 3. Caveats the UI must show

| # | Where | Wording |
|---|---|---|
| C1 | Small note directly under the 3 summary figures (always) | "Contracts only. Amounts are obligations (money committed), not payments. Data is reported by agencies and may be corrected later." |
| C2 | Banner above results **when FY2026 is selected** (and as a "Still being reported" tag on the FY2026 chart bar) | "FY2026 is still being reported. Agencies report contracts with a delay, and Department of Defense contract data is delayed an extra 90 days, so these totals will grow." |
| C3 | Same note as C1, extra sentence **when the search involves DoD** (agency = Department of Defense, or DoD is in the top 10 agencies) | "Department of Defense contract data is published 90 days late, so recent months are incomplete." |
| C4 | Next to any negative figure (summary, top-10 row, table row), as an info icon | "A negative amount means the government reduced or cancelled money it had previously committed (a de-obligation), which happens during contract changes or closeout." |
| C5 | Under the top 25 table | "'Total committed (all years)' covers each contract's full history, so it will not add up to this year's total above. Figures may differ slightly from USAspending.gov due to data update timing." |
| C6 | Under the company search box (helper text) | "Large companies may appear under several names or subsidiaries. Results cover the name you select." |
| C7 | Empty result | "No contracts found for [search] in FY2025. Try another fiscal year or check the spelling." |

---

## 4. Example searches (first / empty screen)

Show three clickable chips under the search box, labeled "Try an example":

1. **Agency:** "Department of Veterans Affairs" — FY2025
2. **Company:** "Booz Allen Hamilton Inc." — FY2025
3. **Industry:** "541512 – Computer Systems Design Services" — FY2025

(Builders: confirm each returns results with the live API; the recipient name must
match the autocomplete spelling exactly.)

---

## 5. Header and footer copy

- **App name:** "Contract Lens"
  (alternates: "FedSpend Snapshot", "Contract Compass")
- **Tagline:** "See who the federal government contracts with, for how much, and for what — by agency, company or industry."
- **Footer / data source line:** "Data: USAspending.gov (U.S. Department of the Treasury), contracts only. Amounts are obligations by federal fiscal year (Oct 1 – Sep 30). Agency-reported data may be delayed or revised. This is an unofficial prototype, not a government site."

---

Where to check rules: USAspending data dictionary (usaspending.gov/data-dictionary),
FAR Part 4 (contract reporting) and FAR 4.6 (FPDS), SAM.gov for recipient/UEI.
