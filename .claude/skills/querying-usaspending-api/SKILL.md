---
name: querying-usaspending-api
description: Builds requests to the USAspending.gov API v2 (award search, spending by category, spending over time, award detail, autocomplete, references), handles filters and pagination, and maps response fields to the UI. Use when fetching federal spending data or deciding which endpoint answers a question.
---

# Querying the USAspending API

- Base URL: `https://api.usaspending.gov`
- No API key. JSON in and out. Most search endpoints are **POST** with a JSON body.
- Live docs: https://api.usaspending.gov/docs/endpoints — check a field there before relying on it.

## Endpoints the proof of concept needs

| Question | Method | Path |
|---|---|---|
| List matching awards | POST | `/api/v2/search/spending_by_award/` |
| Count awards per type | POST | `/api/v2/search/spending_by_award_count/` |
| Totals by agency | POST | `/api/v2/search/spending_by_category/awarding_agency/` |
| Totals by recipient | POST | `/api/v2/search/spending_by_category/recipient/` |
| Totals by industry | POST | `/api/v2/search/spending_by_category/naics/` |
| Totals by product/service | POST | `/api/v2/search/spending_by_category/psc/` |
| Totals by fiscal year/month | POST | `/api/v2/search/spending_over_time/` |
| One award's detail | GET | `/api/v2/awards/<generated_award_id>/` |
| Autocomplete agency / recipient / NAICS / PSC | POST | `/api/v2/autocomplete/awarding_agency/`, `/recipient/`, `/naics/`, `/psc/` |
| Agency list | GET | `/api/v2/references/toptier_agencies/` |
| Award type codes | GET | `/api/v2/references/award_types/` |
| Large export | POST | `/api/v2/download/awards/` (async; returns a file URL to poll) |

## Filter object (shared by search endpoints)

```json
{
  "filters": {
    "time_period": [{ "start_date": "2024-10-01", "end_date": "2025-09-30" }],
    "award_type_codes": ["A", "B", "C", "D"],
    "agencies": [{ "type": "awarding", "tier": "toptier", "name": "Department of Defense" }],
    "recipient_search_text": ["Lockheed"],
    "naics_codes": { "require": ["541512"] }
  }
}
```

## Award search example

```json
POST /api/v2/search/spending_by_award/
{
  "filters": { "award_type_codes": ["A","B","C","D"],
               "time_period": [{ "start_date": "2024-10-01", "end_date": "2025-09-30" }] },
  "fields": ["Award ID", "Recipient Name", "Award Amount", "Awarding Agency",
             "Start Date", "End Date", "generated_internal_id"],
  "sort": "Award Amount",
  "order": "desc",
  "limit": 25,
  "page": 1
}
```
Response: `results` (rows keyed by the requested field names) and `page_metadata` (`page`, `hasNext`). Award-type groups can't be mixed in one award search: query contracts and IDVs separately.

Award page link for users: `https://www.usaspending.gov/award/<generated_internal_id>`

## Rules
1. Always send a `time_period`; label results with the fiscal year.
2. Use `limit` ≤ 100 and page with `page` + `hasNext`.
3. Treat slow responses as normal (some searches take seconds); the proxy should time out cleanly with a friendly error.
4. Record each verified request/response pair in `agents/usaspending-api-specialist/knowledge/samples/`.
5. No rate limit is documented; still cache and avoid request bursts.
