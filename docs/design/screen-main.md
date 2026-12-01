# Screen: Main (v1 — the only page)

Owner: Lumen (ui-designer). Tokens: `docs/design/tokens.md` (paste its CSS first).
Flows/behavior belong to Juno; no journey spec existed in `docs/design/` when this was
written, so behavior notes below are visual defaults only — Juno's spec wins on conflicts.
21st.dev and reactbits.dev are blocked from the build environment: everything is
hand-built Tailwind; the "Emulates" line names the pattern for reference only.

---

## Layout

**Desktop (>= 1024px)** — page container `mx-auto w-full max-w-page px-8`, vertical rhythm `space-y-8`.
12-column grid inside results: `grid grid-cols-12 gap-6`.

```
[ Header ]                                  full container width, py-10
[ Search panel (.glass .glass-lg) ]         col-span-12, p-8
[ Figure card ][ Figure card ][ Figure card ]  each col-span-4
[ Bar chart (.glass-strong) col-span-7 ][ Top-10 list (.glass-strong) col-span-5 ]
[ Top-25 awards table (.glass-strong) ]     col-span-12
[ Footer ]                                  py-10
```

**Tablet (640–1023px)** — `px-6`; figure cards `grid-cols-3 gap-4`; chart and top-10 stack (`col-span-12`).

**Mobile (375px)** — `px-4`, `space-y-6`; everything single column `grid-cols-1 gap-4`.
Search panel `p-5 rounded-md` (20px, not 28). Figure cards stack, each horizontal (label left, figure right).
Table becomes a stacked card list (see Table). Copy-link button moves to a full-width button under the figures.

Breakpoints: Tailwind defaults `sm` 640 / `lg` 1024. Nothing wider than 1120px.

---

## Components

### 1. Background
- Source: custom. Emulates React Bits **"Aurora"** / gradient-blob backgrounds (the one background effect on the page).
- Markup: `<div aria-hidden class="fixed inset-0 -z-10 overflow-hidden bg-bg">` containing 4 blobs:
  `div.bg-blob absolute rounded-full blur-[96px] opacity-[var(--blob-opacity)] will-change-transform`
  - blob-1 `bg-[var(--blob-1)] size-[42rem] -top-40 -left-32 animate-blob-1`
  - blob-2 `bg-[var(--blob-2)] size-[36rem] top-[30%] -right-40 animate-blob-2`
  - blob-3 `bg-[var(--blob-3)] size-[34rem] bottom-[-10rem] left-[20%] animate-blob-1 [animation-delay:-12s]`
  - blob-4 `bg-[var(--blob-4)] size-[28rem] top-[60%] left-[-8rem] animate-blob-2 [animation-delay:-20s]`
- Plus a static noise-free top wash: `absolute inset-x-0 top-0 h-[40vh] bg-gradient-to-b from-white/40 to-transparent dark:from-white/0`.
- Mobile: hide blob-4 (`hidden sm:block`), blob sizes x0.6 (`size-[26rem]`), blur stays 96px.
- States: reduced-motion → static (handled in tokens). Reduced-transparency → `--blob-opacity: 0`, flat `bg-bg`.
- Perf: blobs are `fixed`, animate only `transform`; never put `backdrop-filter` on the blobs themselves.

### 2. Header
- Source: custom. Not glass (text sits directly on background; contrast verified on raw blobs: ink 10:1, ink-2 on raw blob 5.8:1 light / 8.3:1 dark).
- `header.py-10 sm:py-12 text-center sm:text-left`
  - App name: `h1.text-display font-bold text-ink` (mobile `text-title`, i.e. `text-title sm:text-display`).
    Optional one-time entrance: emulates React Bits **"BlurText"** — words fade from `blur(8px) opacity-0 translate-y-1` to clear, 60ms stagger, 600ms, once on load. This is the page's one hero animation. Off under reduced-motion.
  - Tagline: `p.mt-2 text-callout text-ink-2 max-w-[56ch]`.
  - Data-source line: `p.mt-3 text-caption text-ink-2 inline-flex items-center gap-1.5` with a 14px database/info icon (`size-3.5`) + "Data: USAspending.gov · updated <date>"; the source name is a link `text-accent-text underline-offset-2 hover:underline`.

### 3. Search panel
- Source: custom glass card. Emulates 21st.dev search-bar/command-input patterns.
- Container: `section.glass glass-lg p-8 max-sm:p-5 max-sm:rounded-md` · inner `space-y-5`.
- Row 1 (desktop): `flex items-center justify-between gap-4` → segmented control left, fiscal-year select right. Mobile: stack, both full width.
- Row 2: search input, full width.
- Row 3: example chips.

#### 3a. Segmented control (Agency / Company / Industry)
- Emulates Apple segmented control / 21st.dev "animated tabs".
- Track: `div[role=radiogroup] relative inline-flex p-1 rounded-sm bg-surface-subtle border border-edge-strong` (mobile `flex w-full`, segments `flex-1`).
- Segment: `button[role=radio] relative z-10 h-9 px-4 text-body font-medium rounded-[9px] transition-colors duration-[var(--duration-fast)]`.
- Sliding thumb: `span.absolute inset-y-1 rounded-[9px] bg-surface-raised shadow-segment transition-[transform,width] duration-[var(--duration-base)] ease-[var(--ease-spring)]` positioned under the selected segment.
- States:
  - default: `text-ink-2`
  - hover: `text-ink`
  - selected (`aria-checked=true`): `text-ink font-semibold` on thumb
  - focus-visible: `outline-2 outline-ring outline-offset-2`
  - active (pressed): `scale-[0.97]` on the segment
  - disabled (while loading, if Juno wants it): `opacity-50 cursor-not-allowed`

#### 3b. Search input + autocomplete
- Emulates 21st.dev "search with suggestions" / command palette.
- Wrapper `relative`. Input: `h-12 w-full rounded-sm pl-11 pr-11 text-callout text-ink placeholder:text-ink-2 bg-surface-raised border border-edge-strong shadow-[inset_0_1px_2px_rgb(15_23_42/0.06)] transition-[box-shadow,border-color] duration-[var(--duration-fast)]`.
  Leading magnifier icon `absolute left-4 top-1/2 -translate-y-1/2 size-5 text-ink-2`. Trailing: clear (x) button `size-8 rounded-full hover:bg-row-hover` when text present, or spinner when fetching.
- States:
  - default: as above
  - hover: `border-ink-2/30`
  - focus: `border-ring ring-4 ring-ring/20 outline-none` (input uses ring instead of the global outline)
  - loading (fetching suggestions): trailing 16px spinner `animate-spin text-ink-2`, input stays editable
  - error (inline, e.g. lookup failed): `border-danger ring-4 ring-danger/15` + helper `p.mt-2 text-caption text-danger` with icon
- Dropdown (`ul[role=listbox]`): `absolute left-0 right-0 top-[calc(100%+8px)] z-30 glass-raised max-h-80 overflow-y-auto p-1.5`. Enter: opacity 0→1 + `translate-y-[-4px]`→0, 150ms.
  - Option `li[role=option] flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] text-body text-ink cursor-pointer`
    - name left (matched substring `font-semibold`), secondary meta right `text-caption text-ink-2` (e.g. agency code / UEI / NAICS code, `tabular-nums`)
    - hover & `aria-selected=true` (keyboard): `bg-accent-soft`
    - active: `bg-accent text-on-accent` (meta also `text-on-accent`)
  - Loading: 3 rows of `skeleton h-5` with `px-3 py-3`.
  - Empty: single row `px-3 py-4 text-body text-ink-2` "No matches for "…"".
  - Error: `px-3 py-4 text-body text-danger` + "Try again" text button `text-accent-text font-medium`.
  - Mobile: dropdown same width as input, `max-h-[50vh]`.

#### 3c. Fiscal-year select
- Native `<select>` styled (best a11y and mobile picker): `h-10 min-w-[9rem] appearance-none rounded-sm pl-3 pr-9 text-body font-medium text-ink bg-surface-raised border border-edge-strong tabular-nums` + chevron icon `absolute right-3 size-4 text-ink-2 pointer-events-none`. Label visible: `text-caption text-ink-2 mr-2` "Fiscal year".
- States: hover `border-ink-2/30`; focus `border-ring ring-4 ring-ring/20`; disabled `opacity-50`.

#### 3d. Example chips
- Emulates 21st.dev pill/badge buttons.
- Row: `flex flex-wrap gap-2` preceded by `span.text-caption text-ink-2` "Try:". Mobile: `flex-nowrap overflow-x-auto -mx-5 px-5 pb-1 snap-x` (horizontal scroll, no visible scrollbar).
- Chip: `button.h-8 px-3.5 rounded-pill text-caption font-medium text-ink bg-surface-subtle border border-edge backdrop-blur-[var(--blur-glass-sm)] transition duration-[var(--duration-fast)]`.
- States: hover `bg-surface-raised shadow-segment`; focus-visible global ring; active `scale-[0.97]`; current (chip matches active search) `bg-accent text-on-accent border-transparent`.
- Perf note: chips are the only small elements with their own blur; if >6 chips, drop the chip blur (`backdrop-blur-none`).

### 4. Results header + copy link
- `div.flex items-end justify-between gap-4`:
  - left: `h2.text-title font-semibold text-ink` = selected entity name; below `p.text-caption text-ink-2` "Fiscal year 2025 · Agency".
  - right: Copy-link button (secondary): `button.h-10 px-4 rounded-sm inline-flex items-center gap-2 text-body font-medium text-accent-text bg-surface-raised border border-edge-strong shadow-segment` with link icon `size-4`.
    - hover `bg-accent-soft`; focus global ring; active `scale-[0.98]`; success (1.5s after click) icon swaps to checkmark, label "Copied", `text-success`.
  - Mobile: button `w-full justify-center h-11` placed below the figure cards.

### 5. Toast (copy-link confirmation)
- Emulates 21st.dev / sonner toast.
- `div[role=status][aria-live=polite] fixed bottom-6 left-1/2 -translate-x-1/2 z-50 glass-raised rounded-pill px-4 py-2.5 inline-flex items-center gap-2 text-body font-medium text-ink animate-toast-in`. Icon `size-4 text-success`. Mobile `bottom-4 max-w-[calc(100%-32px)]`.
- Auto-dismiss 2.5s with opacity fade 200ms. Error variant: icon + text `text-danger` "Couldn't copy — select the address bar instead".

### 6. Summary figure cards (x3)
- Emulates React Bits **"CountUp"** for the numbers (600ms, `--ease-apple`, runs once per new result; reduced-motion → final value instantly). Card shell emulates 21st.dev stat cards.
- Card: `article.glass p-6 max-sm:p-5 flex flex-col gap-2 max-sm:flex-row max-sm:items-baseline max-sm:justify-between`.
  - Label: `h3.text-caption font-medium text-ink-2 uppercase tracking-[0.04em]` (e.g. "Total obligations").
  - Figure: `p.text-display font-semibold text-ink tabular-nums` (mobile `text-title`). Compact currency format, e.g. "$4.82B"; full value in `title` + visually hidden text.
  - Sub line (optional delta / context): `p.text-caption text-ink-2`; positive/negative change uses arrows + text, never color alone.
- States:
  - hover: none (not interactive). If Juno makes them clickable: `hover:-translate-y-0.5 hover:shadow-raised transition`.
  - loading: label `skeleton h-3 w-24`, figure `skeleton h-9 w-36 mt-1`.
  - empty: figure "—" `text-ink-2`, sub line "No obligations recorded".
  - error: whole results area shows the Error state (section 10), cards not rendered.

### 7. Bar chart — obligations by fiscal year (5 bars)
- Source: custom SVG or Recharts with custom shapes (no glass inside the chart). Emulates 21st.dev bar-chart card.
- Card: `section.glass-strong p-6 max-sm:p-5` · header `h3.text-callout font-semibold text-ink` + `p.text-caption text-ink-2` "Obligations by fiscal year".
- Plot: height 240px desktop / 200px mobile; 5 bars, bar width 40% of slot, top corners radius 8px, bottom square.
  - Gridlines: 3 horizontal `stroke: var(--gridline)` 1px; y-axis labels `text-caption text-ink-2 tabular-nums` compact ("$2B").
  - X labels: `text-caption text-ink-2` "FY21"…"FY25"; selected FY label `text-ink font-semibold`.
  - Bar fill `var(--bar)`; selected FY bar `var(--bar-selected)`.
  - Value label above selected bar always visible: `text-caption font-semibold text-ink tabular-nums`.
- States:
  - hover bar: fill `var(--bar-hover)` (selected stays accent), tooltip `glass-raised rounded-sm px-3 py-2 text-caption text-ink` with FY + full dollar value.
  - focus: each bar is focusable (`tabindex=0`, `aria-label="FY2024: $1,234,567,890"`); focus shows 2px `var(--focus-ring)` outline around the bar + tooltip.
  - loading: 5 `skeleton` bars of heights 40/60/50/75/65% with `rounded-t-[8px]`.
  - empty (all zero): flat bars hidden, centered `text-body text-ink-2` "No obligations in the last 5 fiscal years".
  - enter animation: bars grow from 0 height, 500ms, 40ms stagger; off under reduced-motion.
- A11y: provide a visually hidden `<table>` with the 5 values.

### 8. Top-10 list with proportional bars
- Emulates 21st.dev "ranked list / leaderboard".
- Card: `section.glass-strong p-6 max-sm:p-5` · header like chart ("Top 10 recipients" / "Top 10 agencies" depending on mode).
- `ol.mt-4 space-y-3`; each `li.grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 gap-y-1.5`:
  - rank `text-caption font-semibold text-ink-2 tabular-nums`
  - name `text-body font-medium text-ink truncate` (full name in `title`)
  - amount `text-body font-semibold text-ink tabular-nums text-right`
  - bar row (col 2–3): track `h-1.5 rounded-pill bg-bar-track`, fill `h-full rounded-pill bg-bar` width = value / max * 100%; #1 uses `bg-bar-selected`.
- States: hover row (if clickable) `bg-row-hover rounded-sm -mx-2 px-2`; focus global ring; loading 10 rows of `skeleton h-4` + `skeleton h-1.5`; empty "No recipients found for this year" `text-ink-2 py-8 text-center`.
- Bars animate width 0→value 500ms on new results; off under reduced-motion.

### 9. Top-25 awards table
- Emulates 21st.dev / shadcn data table. Sits on `glass-strong` (readable surface; no per-row blur).
- Card: `section.glass-strong p-0 overflow-hidden` · header block `px-6 pt-6 pb-4` (title + caption "Top 25 awards by obligated amount").
- Desktop table: `table.w-full text-body` inside `div.overflow-x-auto`.
  - thead: `sticky top-0 bg-surface-strong` row `text-caption font-semibold text-ink-2 uppercase tracking-[0.04em]`, cells `px-4 py-3 text-left border-b border-divider`; numeric headers `text-right`.
  - Columns: # · Award ID (`font-mono text-caption`, link `text-accent-text hover:underline` to USAspending award page, opens new tab with external-link icon `size-3.5`) · Recipient · Awarding agency · Type · Obligated (`text-right tabular-nums font-semibold`).
  - tbody rows `border-b border-divider last:border-0 even:bg-row-zebra hover:bg-row-hover transition-colors`, cells `px-4 py-3 align-top`; first/last cell `pl-6` / `pr-6`.
  - Long text: recipient & agency `max-w-[18rem] truncate` with `title`.
- Mobile (<640px): no table; `ul.divide-y divide-divider` of cards, each `li.px-5 py-4 space-y-1`: line 1 recipient (`text-body font-medium text-ink`) + amount right (`font-semibold tabular-nums`); line 2 `text-caption text-ink-2` "Agency · Type"; line 3 award ID link.
- States:
  - focus: links get global ring; rows not focusable unless clickable.
  - loading: 8 rows, each cell a `skeleton h-4` with widths 8/24/40/32/16/20%.
  - empty: `py-12 text-center` icon `size-8 text-ink-2` + `text-body text-ink-2` "No awards found for this selection".
  - error: see section 10.

### 10. Page-level empty and error states
- **Initial (no search yet)**: results area replaced by a `glass p-10 text-center` card: icon `size-10 text-accent-text`, `h2.text-title font-semibold text-ink` "Search federal spending", `p.text-body text-ink-2 max-w-[44ch] mx-auto` explanation, plus the example chips repeated.
- **No results**: same card layout, icon search-x `text-ink-2`, title "No results for "…"", body suggests switching Agency / Company / Industry or fiscal year.
- **Error (API down / timeout)**: `glass p-8` card with `border-danger/40`; icon alert `size-8 text-danger`; title `text-title font-semibold text-ink` "We couldn't reach USAspending.gov"; body `text-body text-ink-2`; primary button "Try again": `h-11 px-5 rounded-sm bg-accent text-on-accent font-semibold hover:bg-accent-hover active:bg-accent-pressed active:scale-[0.98] shadow-segment`, focus global ring; loading → spinner + "Retrying…".
- **Loading (whole results)**: render the real layout with skeletons (sections 6–9). Add `aria-busy=true` on the results region. Never show a blank page.

### 11. Footer
- `footer.py-10 text-center sm:text-left text-caption text-ink-2 space-y-1 border-t border-divider mt-12`.
  - "Data from USAspending.gov (U.S. Department of the Treasury). Figures are obligations, not outlays." link `text-accent-text hover:underline`.
  - "Proof of concept · Not an official government site."
- Not glass (sits on the background; contrast verified as for the header).

---

## States summary (applies everywhere)
| State | Visual rule |
|---|---|
| default | tokens above |
| hover | 150ms; surfaces step up one fill (`subtle → raised`) or `bg-row-hover`; no hover-only information |
| focus | `:focus-visible` 2px `--focus-ring` outline, 2px offset; inputs/select use border-ring + 4px ring at 20% |
| active | `scale-[0.97–0.98]`, pressed accent `--accent-pressed` |
| loading | `.skeleton` shimmer placeholders in final layout; spinners only inside inputs/buttons |
| empty | centered `text-ink-2` message + next-step suggestion |
| error | `text-danger` + icon + text (never color alone) + "Try again" |

## Notes and trade-offs
- **Readability over effect**: light-mode glass fill is 50% white (skill range 8–16%) — at 14% secondary and accent text dropped below 4.5:1 over the violet blob. Data surfaces (chart, top-10, table) use `glass-strong` at 82%.
- **Glass depth**: max two layers (page → card → dropdown/toast). Inputs/select inside the panel are solid `surface-raised`, not extra glass.
- **Performance**: at most ~6 elements with `backdrop-filter` on screen (panel, 3 figure cards, 3 glass-strong sections use cheap 12px blur). Table rows and list items never get blur. Background blobs animate only `transform`. On low-end mobile, if scrolling janks, Felix may drop the chart/table blur entirely — `glass-strong` is 82% opaque, so it looks almost the same.
- **One hero animation** (header BlurText) + **one background effect** (Aurora blobs). CountUp and bar growth are short, data-tied and disabled under reduced-motion.
- **Numbers**: always `tabular-nums`, currency right-aligned, compact format in cards/chart, full dollar value in table, tooltips and screen-reader text.
- **Dark mode** follows `prefers-color-scheme` only (no toggle in v1).
