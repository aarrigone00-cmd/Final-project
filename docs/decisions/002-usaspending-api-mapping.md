# 002 — USAspending API mapping for Version 1

- Status: Proposed (Quinn, USAspending API Specialist)
- Date: 2026-12-01
- Audience: Nova (builds `/api/autocomplete` and `/api/search` as Netlify Functions), Felix (UI), Orchestrator

## What we checked, and how

`api.usaspending.gov` is **blocked from this environment** (the egress proxy refused the connection with 403).
No live calls were made. Everything below comes from the official API contracts in the
`fedspendingtransparency/usaspending-api` GitHub repo (`master` branch, read on 2026-12-01):

- `usaspending_api/api_contracts/contracts/v2/autocomplete/{awarding_agency,awarding_agency_office,recipient,naics}.md`
- `usaspending_api/api_contracts/contracts/v2/search/{spending_by_award,spending_by_award_count,spending_over_time}.md`
- `usaspending_api/api_contracts/contracts/v2/search/spending_by_category/{recipient,awarding_agency}.md`
- `usaspending_api/api_contracts/contracts/v2/awards/last_updated.md`
- `usaspending_api/api_contracts/search_filters.md`

Labels used below:
- **Verified (contract)**: the path, request field, or response field appears in the contract.
- **Inferred**: my reading of how the data behaves, or a choice I am recommending. Should be checked against the live API once someone can reach it.

The sample responses in `netlify/functions/_fixtures/` follow the contract shapes. **The numbers and award IDs in them are made up** (realistic, not real).

---

## 1. Shared building blocks

### 1.1 Fiscal year to date range
A federal fiscal year runs Oct 1 to Sep 30. FY `N` is:

```
start_date = (N-1)-10-01      end_date = N-09-30
FY2025  ->  2024-10-01 .. 2025-09-30
```
Verified (contract): `time_period` is an array of `{start_date, end_date}` in `YYYY-MM-DD`. `search_filters.md` says the website itself turns a fiscal year into this date range.
Verified (contract): search dates can't go earlier than 2007-10-01. FY2021–FY2026 (and the 5-year history back to FY2017) are well within that limit.

### 1.2 Contracts only
`"award_type_codes": ["A","B","C","D"]`. These are the contract types: BPA call, purchase order, delivery order, and definitive contract. Verified (contract).
IDVs (`IDV_*`) are left out on purpose.

### 1.3 One search filter, picked by `type`

| App `type` | Filter added to `filters` | Notes |
|---|---|---|
| `agency` | `"agencies": [{"type":"awarding","tier":"toptier","name": value}]` | Verified (contract): AgencyObject. `name` must be the exact toptier agency name, e.g. `"Department of Defense"`. |
| `recipient` | `"recipient_search_text": [value]` | Verified (contract): "Text searched across a recipient's name, UEI, and DUNS." **Inferred:** this is a text match, not an exact match. `"LOCKHEED MARTIN CORPORATION"` can also catch other recipients whose names contain that text. |
| `naics` | `"naics_codes": {"require": [value]}` | Verified (`search_filters.md`): `require` matches codes that **start with** the value. So `"5415"` includes 541511, 541512, and so on. |

We call the result **BASE_FILTERS(fy)**:
```json
{
  "time_period": [{"start_date": "2024-10-01", "end_date": "2025-09-30"}],
  "award_type_codes": ["A", "B", "C", "D"],
  "agencies": [{"type": "awarding", "tier": "toptier", "name": "Department of Defense"}]
}
```
(For `recipient` or `naics`, swap `agencies` for that row's filter.)

---

## 2. `POST /api/autocomplete`

All three upstream calls are **POST** with body `{"search_text": <text>, "limit": 10}`. Verified (contract): `search_text` is required, and `limit` is optional (default 10, max 500).
Recommendation (inferred): only call upstream when the trimmed text is at least 2 characters long. Otherwise return `{"results": []}`.

### 2.1 `type: "agency"` → `POST /api/v2/autocomplete/awarding_agency/`
Request:
```json
{"search_text": "Defense", "limit": 10}
```
Response shape (verified): `{"results": [AwardingAgencyMatchObject], "messages": [string]}`. Each result looks like this:
`id` (number), `toptier_flag` (bool), `toptier_agency {toptier_code, abbreviation|null, name}`, `subtier_agency {abbreviation|null, name}`.

Mapping (inferred, recommended):
- Each result's `toptier_agency` → one item. Remove duplicates by `toptier_agency.name`, because a match on a sub-agency such as "Defense Logistics Agency" also brings back its parent, DoD.
- `id` = `toptier_agency.name` (this is the exact string the `agencies` filter needs)
- `label` = `toptier_agency.name`
- `sublabel` = `toptier_agency.abbreviation` (leave it out when null)

Caveat (verified): the contract marks this endpoint **Deprecated** and points to `/api/v2/autocomplete/awarding_agency_office/`. That replacement returns agencies, sub-agencies, and offices in a more complex nested shape (`toptier_agency{code,name,abbreviation,subtier_agencies,offices}`, ...). The deprecated endpoint is still in the contract, and it is simpler for v1, so we use it. Fallback if it ever stops working: `GET /api/v2/references/toptier_agencies/` (the full toptier list), cached and filtered on our side.

Fixture: `netlify/functions/_fixtures/autocomplete_awarding_agency.json`

### 2.2 `type: "recipient"` → `POST /api/v2/autocomplete/recipient/`
Request:
```json
{"search_text": "Lockheed", "limit": 10}
```
Response shape (verified): `{"results": [{"recipient_name": string|null, "recipient_level": string|null, "uei": string|null, "duns": string|null}], "messages": [string]}`.
Verified (contract): `uei` and `duns` are only filled in when the search text matched a UEI or DUNS. `recipient_level` is deprecated. The contract's own example shows the same name returned twice.

Mapping (inferred, recommended):
- Skip rows where `recipient_name` is null. Remove duplicates by `recipient_name`.
- `id` = `recipient_name`, `label` = `recipient_name`
- `sublabel` = `"UEI " + uei` when `uei` is present, otherwise leave it out.

Fixture: `netlify/functions/_fixtures/autocomplete_recipient.json`

### 2.3 `type: "naics"` → `POST /api/v2/autocomplete/naics/`
Request:
```json
{"search_text": "5415", "limit": 10}
```
Response shape (verified): `{"results": [{"naics": string, "naics_description": string, "year_retired": number|null}]}`. The contract does not list a `messages` field for this endpoint.

Mapping (inferred, recommended):
- Skip rows where `year_retired` is not null (retired codes).
- `id` = `naics` (the code as a string, e.g. `"541512"`)
- `label` = `naics + " – " + naics_description`
- No `sublabel`.

Fixture: `netlify/functions/_fixtures/autocomplete_naics.json`

---

## 3. `POST /api/search`

Input: `{type, value, label, fy}`. Nova makes **four upstream calls in parallel** (plus one optional call for `asOf`).

### 3.1 `summary.totalObligated` and `byYear` → `POST /api/v2/search/spending_over_time/`
One call covers both. Ask for 5 fiscal years ending at the selected FY. For `fy = 2025`, that is FY2021–FY2025:
```json
{
  "group": "fiscal_year",
  "spending_level": "transactions",
  "filters": {
    "time_period": [{"start_date": "2020-10-01", "end_date": "2025-09-30"}],
    "award_type_codes": ["A", "B", "C", "D"],
    "agencies": [{"type": "awarding", "tier": "toptier", "name": "Department of Defense"}]
  }
}
```
Response (verified fields): `group`, `spending_level`, `results[]` where each row is `{time_period: {fiscal_year: "2025"}, aggregated_amount, Contract_Obligations, ..., total_outlays|null, ...}`, plus `messages`.
Verified: results come back sorted oldest year first. `fiscal_year` is a **string**.

| App field | Source |
|---|---|
| `byYear[].fy` | `Number(results[i].time_period.fiscal_year)` |
| `byYear[].amount` | `results[i].aggregated_amount` |
| `summary.totalObligated` | `aggregated_amount` of the row whose `fiscal_year` equals the selected `fy` (0 if that row is missing) |

Inferred:
- Return all 5 years, in order. If a year is missing from the response, add it with `amount: 0`.
- `aggregated_amount` with `spending_level: "transactions"` = the total of contract obligations (transaction amounts) **dated within** each FY. That is the right meaning for "obligated in FY X". It can be negative, because deobligations count too.

Fixture: `netlify/functions/_fixtures/spending_over_time.json` (DoD, FY2021–FY2025)

### 3.2 `summary.awardCount` → `POST /api/v2/search/spending_by_award_count/`
```json
{
  "spending_level": "awards",
  "filters": { ...BASE_FILTERS(fy) }
}
```
Response (verified): `{"results": {"grants", "loans", "contracts", "direct_payments", "other", "idvs"}, "spending_level", "messages"}`, all numbers.

| App field | Source |
|---|---|
| `summary.awardCount` | `results.contracts` |

Inferred: this counts awards with **any activity** in the FY, not just awards made in that FY. (The award-search time period by default compares the FY range against each award's latest transaction date and its signed date.) The alternative is `"date_type": "new_awards_only"` inside the `time_period` object (verified to exist in `search_filters.md`), which counts only awards whose first transaction falls in the FY. **Not used in v1.** Flagged for the Orchestrator.

Fixture: `netlify/functions/_fixtures/spending_by_award_count.json`

### 3.3 `summary.averageAward` (computed, no upstream call)
`averageAward = awardCount > 0 ? totalObligated / awardCount : 0`
Plain-language meaning: **average FY obligations per contract award that had activity in the FY**. It is *not* the average total value of an award. Felix should label it with that in mind, e.g. "Average obligated per award".

### 3.4 `top` → `POST /api/v2/search/spending_by_category/<category>/`
| App `type` | Upstream path | `top.kind` |
|---|---|---|
| `agency` | `/api/v2/search/spending_by_category/recipient/` | `"recipient"` |
| `naics` | `/api/v2/search/spending_by_category/recipient/` | `"recipient"` |
| `recipient` | `/api/v2/search/spending_by_category/awarding_agency/` | `"agency"` |

Request:
```json
{
  "filters": { ...BASE_FILTERS(fy) },
  "spending_level": "transactions",
  "limit": 10,
  "page": 1
}
```
(The contract examples also include `"category": "recipient"` in the body. It does no harm, but the path already sets the category.)

Response (verified): `{category, spending_level, limit, page_metadata{page, next, previous, hasNext, hasPrevious}, results[], messages}`.
- recipient rows: `{amount, recipient_id, name, code, uei, total_outlays}`. Note: the contract's data-structure section lists `id`, but its example shows `recipient_id`. Read neither one.
- awarding_agency rows: `{amount, total_outlays, name, code, id}` (`code` = abbreviation, e.g. `"DOD"`)
- Verified: rows come back sorted by `amount`, highest first.

| App field | Source |
|---|---|
| `top.items[].name` | `results[i].name` (if null, show `"Unknown"`) |
| `top.items[].amount` | `results[i].amount` |

Inferred: recipient names are UPPER CASE. Rows such as `"MULTIPLE RECIPIENTS"` or redacted names can appear. Pass them through unchanged.
Total: don't add up these 10 rows to get the total. The total comes from 3.1.

Fixtures: `spending_by_category_recipient.json` (DoD FY2025), `spending_by_category_awarding_agency.json` (recipient "LOCKHEED MARTIN CORPORATION", FY2025; includes a negative row to test deobligations)

### 3.5 `awards` → `POST /api/v2/search/spending_by_award/`
```json
{
  "filters": { ...BASE_FILTERS(fy) },
  "fields": ["Award ID", "Recipient Name", "Award Amount", "Awarding Agency",
             "Start Date", "End Date", "Description", "generated_internal_id", "NAICS"],
  "sort": "Award Amount",
  "order": "desc",
  "limit": 25,
  "page": 1,
  "spending_level": "awards"
}
```
Verified (contract): all nine field names are valid (`NAICS` is listed as a contract-only field) for contract searches (`Start Date`, `End Date`, `Award Amount` are listed as contract-specific). `sort` must be one of the requested fields. `order` is `asc`/`desc`. `limit` defaults to 10.
Response (verified): `{spending_level, limit, results[], page_metadata{page, hasNext, last_record_unique_id?, last_record_sort_value?}, messages?}`. Each row is keyed by the requested field names, plus `internal_id` (number). When `Awarding Agency` is requested, the row also includes `awarding_agency_id` and `agency_slug`.
`NAICS` shape (verified from the API source, `usaspending_api/search/v2/views/spending_by_award.py`; the contract does not document it): an object `{"code": string|null, "description": string|null}`. The function also accepts a bare string/number (taken as the code) or a missing value (both null).

| App field | Source |
|---|---|
| `awards[].id` | `"Award ID"` (PIID shown to users) |
| `awards[].internalId` | `generated_internal_id` → link `https://www.usaspending.gov/award/<internalId>`; null (never `""`) when missing or blank |
| `awards[].recipient` | `"Recipient Name"` |
| `awards[].agency` | `"Awarding Agency"` |
| `awards[].amount` | `"Award Amount"` |
| `awards[].startDate` | `"Start Date"` (`YYYY-MM-DD` or null) |
| `awards[].endDate` | `"End Date"` (`YYYY-MM-DD` or null) |
| `awards[].description` | `"Description"` (nullable) |
| `awards[].naicsCode` | `"NAICS".code` (nullable) |
| `awards[].naicsDescription` | `"NAICS".description` (nullable) |

Important (inferred): `"Award Amount"` is the award's **total obligated amount over its whole life**, not just what was obligated in the selected FY. The FY filter decides *which* awards appear, meaning awards with activity in that FY. So the top-25 table can show amounts larger than the FY total for a small recipient. Felix should label the column "Total award obligations" or something similar.

Fixture: `netlify/functions/_fixtures/spending_by_award.json` (DoD FY2025, 25 rows with `NAICS` objects; one row has a null `Description` and null `NAICS`; one row has a null `generated_internal_id`)

### 3.6 `asOf` → `GET /api/v2/awards/last_updated/` (optional)
Verified (contract): response `{"last_updated": string}`. It is an empty string when there is no data. Inferred: the format is `MM/DD/YYYY`.
Recommendation: cache it for about 1 hour. If the call fails or returns an empty string, use the function's own ISO timestamp for `asOf`. No fixture was written; the 8 requested fixtures don't include it. Nova can stub `{"last_updated": "11/28/2026"}`.

---

## 4. Operational notes for Nova
- Upstream base URL: `https://api.usaspending.gov`. Send `Content-Type: application/json`. No API key.
- Run calls 3.1–3.5 with `Promise.all`. Give each call a timeout (about 15 s; inferred), and return a friendly error if any required call fails.
- Cache search responses by `type|value|fy`. No rate limit is documented, but avoid bursts of requests.
- Every search response can include a `messages` array of warnings. Log it; don't show it to users.
- These fixtures follow the contract but **are not captured from the live API**. The first time someone can reach the API, run the five request bodies above and compare. In particular check: `recipient_id` vs `id` in category rows, the `last_updated` date format, whether `spending_over_time` returns zero-value years, and whether the deprecated agency autocomplete still answers. Then save the real pairs in `agents/usaspending-api-specialist/knowledge/samples/`.
