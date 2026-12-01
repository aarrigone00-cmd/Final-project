# Journey — Federal Spending POC (v1, single page)

Owner: Juno (UX). Visual look: Lumen. Labels: Grant (`docs/design/content.md` wins on wording; labels here are provisional).
Scope: one page, **contracts only**, USAspending.gov data, fiscal years FY2021–FY2026 (default FY2025).

## Personas

| Persona | Who | Main question | Searches by | What "done" looks like |
|---|---|---|---|---|
| **Dana** | Small-business owner who sells IT services to the government | "Which agencies buy what I sell, and who wins?" | Industry (NAICS), then Agency | Has a short list of agencies and the top 3 winning companies |
| **Marcus** | Business-development researcher at a mid-size contractor | "How much did my competitor win, from whom, and when do those contracts end?" | Company | Has the competitor's top agencies and end dates of its biggest awards, shares the link with his team |
| **Priya** | Journalist / interested citizen | "How much did one agency spend on contracts and who got it?" | Agency | Can quote a total and a top-recipient name, with a link to the source record |

Shared traits: federal-contracts literate (Dana and Marcus more than Priya), impatient with jargon-free-but-vague wording, need to trust the number and its source.

## Journey stages

### 1. Arrive
- **User goal:** Understand what this page does and whether to trust it.
- **What they see/do:** App name, one-sentence tagline, data-source line ("Data from USAspending.gov, contracts only"). Search panel with Agency selected, FY2025 selected, 3 example chips.
- **Feelings / pain points:** "Is this official? Is it current?" Priya may not know what NAICS means.
- **Opportunity:** Example chips answer "what can I ask?" in one click. Info tooltip on "Industry (NAICS)". Input gets focus-visible ring but no auto-focus jump that hides the tagline on mobile.
- **Success signal:** First interaction (chip click or typing) within ~10 seconds.

### 2. Search
- **User goal:** Find the exact agency, company or industry.
- **What they see/do:** Picks Agency / Company / Industry tab; types 2+ characters; suggestions appear; picks one with mouse or keyboard.
- **Feelings / pain points:** Company names are messy (e.g. "LOCKHEED MARTIN CORP" vs. "Lockheed Martin Corporation"); fear of picking the wrong one.
- **Opportunity:** Suggestions show a second line of context (agency abbreviation, company UEI/location if available, NAICS code + title). Matched text bolded. Fast (250ms debounce) and fully keyboard-driven.
- **Success signal:** A selection is made with no more than one retype.

### 3. Refine
- **User goal:** Look at a different year or switch the thing they searched.
- **What they see/do:** Changes the fiscal-year select; or clears the selection (x on the input) and picks again.
- **Feelings / pain points:** "Did it update?" Worry that changing the year wipes their search.
- **Opportunity:** Changing FY keeps the selection and re-loads results in place (skeletons only in the results area); the chart's highlighted bar moves to the new year. URL updates silently.
- **Success signal:** Users change the year without having to search again.

### 4. Read results
- **User goal:** Get the answer: how much, how many, to whom.
- **What they see/do:** 3 summary figures, bar chart of 5 FYs, top-10 list with bars, top-25 awards table.
- **Feelings / pain points:** Big numbers are hard to read ("$1,234,567,890"). "Obligated" is jargon.
- **Opportunity:** Short-form figures ($1.23B) with exact value in a tooltip/`title`; figures count up once; tooltip on "Obligated". Heading tells them what they're looking at: "Department of Veterans Affairs · FY2025 · Contracts".
- **Success signal:** User can state the total and the #1 recipient/agency aloud without hunting.

### 5. Open an award
- **User goal:** Check the source record or see end dates in detail.
- **What they see/do:** Clicks an award ID in the table; it opens on usaspending.gov in a new tab.
- **Feelings / pain points:** Surprise if a new tab opens without warning; losing their place.
- **Opportunity:** External-link icon + "(opens in new tab)" for screen readers. Page state stays as it was.
- **Success signal:** User returns to the tab and continues without re-searching.

### 6. Share
- **User goal:** Send this exact view to a colleague or editor.
- **What they see/do:** Clicks "Copy link to this search"; toast "Link copied".
- **Feelings / pain points:** "Will the link show the same thing?"
- **Opportunity:** URL always reflects type + selection + FY, so the link (and browser back/refresh) reproduces the view.
- **Success signal:** Pasted link opens to the same results.

## Edge states in the journey
- **No results:** Plain message ("No contract awards found for X in FY2025") + suggestions: try another fiscal year (one-click buttons for neighbouring years) or an example chip.
- **Error:** "We couldn't reach USAspending.gov. This is usually temporary." + **Try again** button. Search and year stay filled in.
- **Slow load (>4s):** Skeletons keep shimmering; small text appears "Still loading — USAspending.gov can be slow for large agencies."
