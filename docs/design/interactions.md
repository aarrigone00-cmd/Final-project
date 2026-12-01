# Interactions — Federal Spending POC (v1, single page)

Owner: Juno (UX). Visual tokens (colors, radii, shadows): Lumen. Wording: Grant's `docs/design/content.md` wins over any label here.
Network note: 21st.dev and reactbits.dev are blocked from the build environment. "Pattern" names below are references only; Felix hand-builds each one.

## Global motion rules
- Every animation either gives feedback or points attention. Nothing decorative.
- UI feedback 150–250ms. Content entering: **ease-out** (`cubic-bezier(0.16, 1, 0.3, 1)`). Leaving: **ease-in** (`cubic-bezier(0.4, 0, 1, 1)`), shorter (~120ms).
- Only loading states loop.
- **`prefers-reduced-motion: reduce`**: no translate/scale/count-up/shimmer. Fades are allowed at ≤100ms or replaced by instant change. One global CSS block plus a `useReducedMotion()` hook for JS-driven effects (count-up, chart).
- Only animate `opacity` and `transform` (no layout-shifting animations).

## Page flow (one page, state machine)

```
FIRST SCREEN ──(chip click / pick suggestion)──> LOADING ──> RESULTS
                                                   │  ├──> NO RESULTS
                                                   │  └──> ERROR ──(Try again)──> LOADING
RESULTS ──(change FY)──> LOADING (results area only, search panel untouched)
RESULTS ──(clear input / switch search type)──> FIRST SCREEN (chips return)
Page load with ?type=&id=&fy= in URL ──> LOADING directly
```

URL query string: `?type=agency|company|naics&id=<code>&name=<display name>&fy=2025`. Use `history.replaceState` for FY changes and `pushState` for a new selection, so Back returns to the previous search. Invalid/missing params fall back to the first screen with FY2025.

---

## 1. Search type (segmented control: Agency / Company / Industry (NAICS))
- **Trigger:** Click, or arrow keys when the control has focus.
- **Feedback:** Selected-pill indicator slides under the chosen option; input placeholder changes (e.g. "Search agencies, e.g. Veterans Affairs"). If a selection existed, it is cleared and results return to the first screen; focus stays on the control.
- **Duration/easing:** Indicator 200ms ease-out.
- **Reduced motion:** Indicator jumps instantly.
- **Keyboard/ARIA:** `role="radiogroup"` with `role="radio"` items (roving tabindex). Left/Right (and Up/Down) move and select; Tab moves into the search input. Info icon beside "Industry (NAICS)" opens a tooltip (see 12).
- **Pattern:** Segmented control / animated tabs (21st.dev-style), hand-built.

## 2. Search input + autocomplete (combobox)
- **Trigger:** Typing in the input.
- **Rules:**
  - Debounce **250ms**; minimum **2 characters** (under 2: list closed, no request).
  - Cancel the in-flight request when a new one starts (AbortController); ignore stale responses.
  - Max 8 suggestions. Matched text in bold. Second line gives context (agency abbreviation / company location or UEI if available / NAICS code + title).
  - While fetching: small spinner inside the input's right edge (not a full skeleton).
  - Zero matches: list shows one non-selectable row "No matches for 'xyz'. Check the spelling or try a shorter name."
  - Suggestion fetch error: one row "Suggestions unavailable. Try again in a moment." (no blocking dialog).
- **Feedback:** List fades in and slides down 4px.
- **Duration/easing:** In 150ms ease-out; out 100ms ease-in.
- **Reduced motion:** Appears/disappears instantly.
- **Keyboard:**
  | Key | Behavior |
  |---|---|
  | Down / Up | Opens list if closed (and ≥2 chars); moves active option; wraps top↔bottom. Active option scrolls into view. Focus stays in the input (`aria-activedescendant`). |
  | Enter | Selects the active option. If none active and exactly one suggestion exists, select it. Otherwise does nothing (no free-text search in v1). |
  | Escape | First press closes the list; second press clears the input text. |
  | Tab | Closes list without selecting; moves focus on normally. |
  | Home / End | Move the text cursor (standard input behavior), not the list. |
- **Mouse:** Hover highlights an option (same style as keyboard active). Click selects. Clicking outside closes the list.
- **ARIA:** Input `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant`. List `role="listbox"`, options `role="option"` with `aria-selected` on the active one. Visible label above the input (not placeholder-only).
- **Pattern:** Accessible combobox (WAI-ARIA APG "combobox with listbox popup").

## 3. Making a selection
- **Trigger:** Option chosen (Enter or click) or example chip clicked.
- **Feedback:** Input shows the chosen name, with a clear (x) button at its right. List closes. Results area goes to loading. URL updates.
- **Focus management:** Focus moves to the **results heading** (`<h2 tabindex="-1">`, e.g. "Department of Veterans Affairs · FY2025 · Contracts") once results render; during loading focus stays on the input. If the user has moved focus elsewhere in the meantime, don't steal it.
- **Duration/easing:** Instant for the input; results area per 6.
- **Reduced motion:** Same (no motion involved).

## 4. Clear selection (x in input)
- **Trigger:** Click x, or Escape twice in the input.
- **Feedback:** Input empties, results area fades back to first screen (chips return), URL query string removed.
- **Focus:** Moves to the empty input.
- **Duration/easing:** Results fade out 120ms ease-in; first-screen content fades in 150ms ease-out.
- **Reduced motion:** Instant swap.
- **ARIA:** Button `aria-label="Clear search"`.

## 5. Fiscal-year select (FY2021–FY2026, default FY2025)
- **Trigger:** Change value (native `<select>` — keyboard and screen-reader support for free).
- **Feedback:** If a selection exists, results area reloads (6); search input untouched. The highlighted bar in the chart moves to the new year. URL `fy` updated with `replaceState`. If no selection, the value is just remembered.
- **Focus:** Stays on the select (don't jump to results for a refine action).
- **Label:** "Fiscal year" with tooltip: "Federal fiscal year runs Oct 1 – Sep 30. FY2025 = Oct 2024 – Sep 2025." FY2026 option shows "(in progress)".
- **Duration/easing / Reduced motion:** n/a (native control).

## 6. Example-search chips (first screen only)
- **Trigger:** Click / Enter / Space on a chip. Three chips, one per search type (e.g. "Department of Veterans Affairs", "Booz Allen Hamilton", "541512 Computer systems design"); final picks with Grant.
- **Feedback:** Hover: slight lift (translateY -1px) + border highlight. Press: scale 0.98. Then the segmented control switches to the chip's type, the input fills, and behavior follows 3.
- **Duration/easing:** Hover 150ms ease-out; press 100ms.
- **Reduced motion:** Color/border change only, no lift/scale.
- **ARIA:** Real `<button>`s inside a group labelled "Example searches".

## 7. Loading (skeletons)
- **Trigger:** Any results request starts.
- **Feedback:** Results area keeps its layout and shows skeletons in the exact shape of what's coming: 3 figure blocks, chart block with 5 bar stubs, 10 list rows, 8 table rows. Soft shimmer sweep. Previous results (when refining FY) are replaced by skeletons, not dimmed, to avoid showing wrong-year numbers.
- **Slow load:** After 4s, a line appears under the heading: "Still loading — USAspending.gov can be slow for large searches."
- **Duration/easing:** Shimmer 1.4s linear loop. Skeletons appear after a **150ms delay** (prevents a flash on fast responses).
- **Reduced motion:** Static skeleton blocks, no shimmer.
- **ARIA:** Results region `aria-busy="true"` during load. Polite announcement (see 15).
- **Pattern:** Skeleton loader (custom).

## 8. Summary figures (Total obligated / Number of awards / Average award)
- **Trigger:** Results arrive.
- **Feedback:** Numbers count up from 0 to their value **once** per new result set. Short format ($1.23B, 4,512, $273K); exact value in a tooltip and in the accessible name.
- **Duration/easing:** 700ms ease-out (decelerating). Blocks fade in 200ms with 50ms stagger.
- **Reduced motion:** Final values shown immediately; no stagger.
- **ARIA:** Screen readers get the final value only (animated text `aria-hidden`, a visually hidden span with the final value) — never read intermediate numbers.
- **Pattern:** Count-up number, like React Bits CountUp (hand-built with `requestAnimationFrame`).

## 9. Bar chart — obligations by fiscal year (last 5 FYs ending at selected FY)
- **Trigger:** Results arrive; FY changes.
- **Feedback:** Bars grow from the baseline; selected FY bar in accent color, others muted. Hover/focus on a bar shows a tooltip "FY2024: $1.23B obligated". Clicking a bar (other than the selected one) sets the FY select to that year (shortcut for 5).
- **Duration/easing:** Grow 400ms ease-out, 40ms stagger left to right. On FY change only the highlight color moves (200ms) if the 5-year window is unchanged.
- **Reduced motion:** Bars drawn at final height; highlight change instant.
- **Keyboard/ARIA:** Each bar is a focusable button (`aria-label="FY2024, $1.23 billion obligated. Show this year."`, `aria-pressed` on the selected year). Provide a visually hidden data table equivalent of the chart.

## 10. Top-10 list with proportional bars
- **Content:** "Top companies" (agency / industry searches) or "Top agencies" (company searches). Each row: rank, name, amount, share bar (width relative to #1).
- **Trigger:** Results arrive.
- **Feedback:** Bars fill left-to-right from 0 to their width. Row hover: background highlight.
- **Duration/easing:** Fill 500ms ease-out, 30ms stagger.
- **Reduced motion:** Bars shown at final width.
- **v1:** Rows are not clickable (avoid implying a drill-down that doesn't exist). Long names truncate with full name on hover/`title`.

## 11. Top-25 awards table
- **Columns:** Award ID, Company, Agency, Amount, Start date, End date. Sorted by amount, descending (no re-sorting in v1).
- **Row hover:** background highlight 150ms; no lift (tables shouldn't jump).
- **Award ID link:** opens usaspending.gov award page in a new tab (`target="_blank" rel="noopener noreferrer"`), external-link icon, visually hidden "(opens in new tab)". Focus ring visible.
- **Mobile:** Table scrolls horizontally inside its container with a right-edge fade hint; Award ID column sticky.
- **Reduced motion:** Hover color change only (no motion anyway).
- **ARIA:** Real `<table>` with `<caption>` ("Top 25 contract awards, FY2025") and `scope="col"` headers.

## 12. Jargon tooltips (info icons)
- **Trigger:** Hover or keyboard focus on the info (i) button; tap on touch.
- **Feedback:** Tooltip fades in above the icon.
- **Duration/easing:** 150ms ease-out after a 300ms hover delay (0ms on focus/tap). Escape closes.
- **Reduced motion:** Instant.
- **Terms (final wording from Grant):** Obligated, Fiscal year, NAICS, Award ID, Average award, Contracts only.
- **ARIA:** Button with `aria-describedby` pointing at the tooltip; tooltip `role="tooltip"`.

## 13. Copy link to this search
- **Trigger:** Click button "Copy link to this search" (visible only when results are shown).
- **Feedback:** Icon swaps link → check for 2s; toast "Link copied" slides up from bottom-center, auto-dismisses after 3s. If Clipboard API fails: toast "Couldn't copy. Copy the address bar instead." and select-all the URL in a read-only field.
- **Duration/easing:** Toast in 200ms ease-out, out 150ms ease-in. Icon swap 150ms crossfade.
- **Reduced motion:** Toast fades only (no slide); icon swaps instantly.
- **ARIA:** Toast in a `role="status"` region (polite). Focus stays on the button.
- **Pattern:** Toast (21st.dev-style), hand-built.

## 14. No results / Error states
- **No results — Trigger:** Request succeeds with zero awards.
  - **Feedback:** Results area replaced by a friendly panel: "No contract awards found for {name} in FY{year}." + buttons for adjacent fiscal years ("Try FY2024") + the example chips. Fade in 200ms ease-out.
  - **Focus:** Moves to the panel heading (like 3).
- **Error — Trigger:** Network failure, timeout (15s), or non-2xx from the API.
  - **Feedback:** Panel: "We couldn't load data from USAspending.gov. This is usually temporary." + **Try again** button (primary). Search input and FY stay filled. No technical codes in the main text (small "Details" disclosure may show the status code).
  - **Try again:** Button shows inline spinner and "Trying again…" and is disabled while the request runs; then normal loading flow (7).
  - **Focus:** Moves to the error heading; Try again is the next Tab stop.
  - **Reduced motion:** Instant swap; spinner replaced by static "Trying again…" text.

## 15. Screen-reader announcements (`aria-live`)
One visually hidden `aria-live="polite"` region (separate from the toast region). Messages:
| When | Announcement |
|---|---|
| Suggestions update | "{n} suggestions available. Use up and down arrows to choose." (or "No matches") — debounced, only after typing pauses |
| Loading starts (after 150ms delay) | "Loading contract data for {name}, FY{year}." |
| Results ready | "Results loaded: {total} obligated across {count} awards." |
| No results | "No contract awards found for {name} in FY{year}." |
| Error | Use `role="alert"` (assertive): "Couldn't load data. Try again button available." |
| FY changed | Covered by loading/results messages. |
| Link copied | Via toast `role="status"`: "Link copied." |

## 16. Buttons and focus (global)
- Hover: background highlight 150ms. Press: scale 0.98 for 100ms (reduced motion: none).
- Focus: always-visible `:focus-visible` ring (Lumen sets color, minimum 3:1 contrast); never `outline: none` without a replacement.
- Tab order: segmented control → search input → clear (x) → fiscal year → chips / results (heading → copy link → chart bars → top-10 → table links).
- Touch targets ≥ 44×44px.
