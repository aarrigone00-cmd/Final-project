---
name: interpreting-federal-spending
description: Explains federal contracting and spending concepts (award types, obligations vs outlays, fiscal years, agencies, NAICS/PSC, recipients, set-asides, data caveats) and turns them into product questions and plain-language UI labels. Use when deciding what the app should show, defining a term, or checking that a number is interpreted correctly.
---

# Interpreting federal spending

## Core definitions the app relies on
- **Obligation:** the government's legal commitment to pay. Most USAspending totals are obligations. Can be negative (de-obligation).
- **Outlay:** money actually paid out. Lags obligations.
- **Federal fiscal year (FY):** Oct 1 – Sep 30. FY2026 = Oct 1, 2025 – Sep 30, 2026. Always label which FY.
- **Award types (USAspending codes):** contracts A, B, C, D; IDVs (indefinite-delivery vehicles) IDV_A…IDV_E; grants 02–05; direct payments 06, 10; loans 07, 08; other 09, 11. Contracts and IDVs are usually shown separately.
- **Awarding vs. funding agency:** who signed the award vs. whose money paid for it. Default to awarding agency and say so.
- **Toptier vs. subtier agency:** department (e.g. Department of Defense) vs. component (e.g. Department of the Army).
- **Recipient:** identified by UEI (Unique Entity ID, replaced DUNS in 2022). Parent recipients roll up subsidiaries.
- **Prime award vs. subaward:** subawards are reported separately and are less complete.
- **NAICS:** industry code of the work. **PSC:** product/service code of what was bought.
- **Set-asides:** small business, 8(a), WOSB, SDVOSB, HUBZone.

## Data caveats the UI must show
- Contract data is reported with a delay (DoD contract data has an extra 90-day delay).
- Totals can change as agencies correct data.
- Award amounts on usaspending.gov may differ slightly between search views and award pages due to timing.

## Turning a user goal into product questions
1. Who is the user (contractor, researcher, journalist, citizen)?
2. What decision are they making?
3. Which 1–3 numbers answer it, over which FY range, for which award types?
4. What caveat must appear next to those numbers?

## Plain-language labels
| Data term | UI label |
|---|---|
| Obligated amount | "Amount committed" (tooltip: legally obligated; may be paid later) |
| Awarding agency | "Agency that awarded it" |
| Recipient | "Company / organization" |
| NAICS | "Industry" |
| Period of performance | "Contract dates" |

Add more labels to `agents/federal-contracts-expert/knowledge/` as they're agreed.

When unsure, point to the USAspending data dictionary, the FAR, or SAM.gov rather than guessing.
