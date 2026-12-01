# QA report: Contract Lens first draft (frontend + Netlify functions)

- Date: 2026-12-01 · Tester: Vera (QA) · Commit under test: `e12940a`
- Scope: the React app (`src/**`, Felix) and the Netlify setup plus functions (`netlify.toml`, `netlify/functions/**`, Nova), tested together in mock mode (`USASPENDING_MOCK=1`).
- **Verdict: no blockers.** The draft is fine to go to `main` for the user's manual Netlify deploy. Fix the 3 major bugs soon. Then run the two "verify after deploy" checks on the deploy preview.

## How it was tested

1. `npm ci` and then `npm run build` (`tsc -b && vite build`). Both passed: 0 vulnerabilities and a 60.8 kB gzipped JavaScript bundle.
2. **Full stack.** `USASPENDING_MOCK=1 npx netlify-cli dev --offline --port 8888` did start, but it crashed on the first page request. While preparing its Edge Functions environment it makes a network fetch (`edge-functions/proxy.js prepareServer: fetch failed`). This is a limit of the sandbox, not an app bug. As a fallback I built `dist/` and ran a small Node server that serves `dist/` with a single-page-app fallback. It sends `/api/autocomplete` and `/api/search` to the **real function default exports**, loaded with `node --experimental-strip-types`. I ran two of these servers:
   - port 8888 with mock mode on;
   - port 8889 with mock mode off. USAspending.gov is blocked from here, so this server shows what really happens when the upstream fails.
3. Playwright (Chromium, deviceScaleFactor 1): 61 scripted checks, plus axe-core and a pixel-based contrast estimate. I looked at all the screenshots.
4. I called the functions directly with curl.

Scripts, screenshots and raw results are in the session scratchpad (temporary): `/tmp/claude-0/-home-user-Final-project/a09df638-c241-5686-8e80-bc6d171e03b5/scratchpad/qa/` (`e2e.cjs`, `debug.cjs`, `axe.cjs`, `contrast.cjs`, `server.mts`, `results.json`, `01-…19-*.png`).

**Mock-mode caveat.** The fixtures return the same data whatever you search for, so every search shows the DoD sample numbers. For example, Lockheed's "Top 10 agencies" share is measured against DoD's $438.62B total. So the "numbers match" checks prove that the UI shows exactly what the function returns. They do not prove the numbers are right for that search.

## Checklist

```
- [x] Build passes (npm run build)
- [ ] Data accuracy: 3 searches match usaspending.gov. BLOCKED, verify after deploy (api.usaspending.gov unreachable here; fixtures are made-up numbers)
- [x] Journey: usability tasks 1–4 can be completed end to end (mock data). See notes per task below
- [x] Edge cases: no results / negative obligations / missing fields / slow API / failed API / offline. "Huge result set" only covered as DoD-scale numbers ($438B, 418,237 awards)
- [~] Accessibility: keyboard path and focus ring OK; screen-reader announcements OK; contrast OK in light mode; bugs #1, #4, #6
- [x] Reduced motion and reduced transparency respected
- [x] Mobile width (375px) and desktop. Touch-target bug #5
- [x] Links to usaspending.gov award pages use the right internal ID and open in a new tab
- [ ] Deploy preview: home page, one search and one function call. NOT RUN, verify after deploy
```

## Results per check (evidence)

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Build | PASS | `vite build` succeeded, no type errors |
| 2 | First screen: name, tagline, data line, Agency + FY2025 default, 3 example chips | PASS | `01-first-screen-desktop.png` |
| 3 | Agency autocomplete by keyboard ("def", Down, Enter) | PASS | `aria-expanded=true`, active option "Department of Defense / DOD" |
| 4 | Company autocomplete by keyboard ("lock", Down, Enter) | PASS | selected "LOCKHEED MARTIN CORPORATION"; C6 helper text shown |
| 5 | Industry autocomplete by keyboard ("5415", Down×4, Enter) | PASS | selected "541512 – COMPUTER SYSTEMS DESIGN SERVICES"; URL `type=naics&value=541512` |
| 6 | Summary numbers match function output | PASS | $438.62B (title $438,620,553,905), 418,237, $1.05M (title $1,048,737). Also matched for FY2024: $449.2B / $1,074,035 |
| 7 | 5 chart bars, the selected year pressed | PASS | FY2021–FY2025 labels match `byYear`; FY2024 shows FY2020–FY2024 |
| 8 | Top 10 names and amounts match | PASS | #1 LOCKHEED MARTIN CORPORATION $51,882,301,445 … #10 TRIWEST $5,701,238,846; the company search's #10 is DOJ at -$3,120,500 with a C4 icon |
| 9 | Awards table: 25 rows, IDs, amounts, links | PASS | `href=https://www.usaspending.gov/award/CONT_AWD_N0001925C0010_9700_-NONE-_-NONE-`, `target=_blank`, `rel=noopener noreferrer`; the popup loaded that exact URL with `window.opener === null` |
| 10 | Focus goes to the results heading after a selection | PASS | focused H2 "Department of Defense · FY2025 · Contracts", 2px ring |
| 11 | FY change: reloads in place, `fy` in URL via replaceState, focus stays on the select, input kept | PASS | history.length 3→3, URL `fy=2024` |
| 12 | Clicking a chart bar changes FY | PASS (focus bug #1) | URL `fy=2023` |
| 13 | Switching search type clears results and shows the first screen | PASS | URL `?type=company`, first screen visible |
| 14 | Back/Forward | PASS | NAICS results → Back → Industry first screen → Back → Lockheed results (input refilled) → Forward ×2 → NAICS |
| 15 | Copy link | PASS | clipboard equals the current URL, toast "Link copied", focus stays on the button; the pasted link opens the same view (`06-copy-link-toast.png`) |
| 16 | Escape: first press closes the list, second clears the input | PASS | |
| 17 | Example chip runs a search | PASS | VA chip → `value=Department+of+Veterans+Affairs` |
| 18 | Error (forced 502) + Try again | PASS | plain message, `role=alert` "Couldn't load data. Try again button available.", input and FY kept, focus on error heading, Try again is the next Tab stop, retry → results with focus on heading (`07-error-502.png`) |
| 19 | Real function 502 (mock off, upstream blocked) | PASS | "We couldn't reach USAspending.gov…", Details shows "status code 502" (`12-real-502-from-function.png`) |
| 20 | Suggestions fail | PASS | "Suggestions unavailable. Try again in a moment." + Try again (`13-suggestions-error.png`) |
| 21 | Offline | PASS | "We couldn't connect. Check your internet connection, then try again." |
| 22 | Slow load (>4s) | PASS | skeleton + "Still loading — …", `aria-busy=true` (`08-slow-loading.png`) |
| 23 | No results | PASS | C7 text, "Try FY2024" / "Try FY2026", chips; focus on panel heading for a new search, stays on the select for a FY change (`09-no-results.png`) |
| 24 | Negative obligations | PASS | "-$1.25M" + C4 info icon on the summary card and the table row (`10-negative-figures.png`); see #7 |
| 25 | Missing fields | PASS (bug #8) | dates show "—", "Unknown" names, no crash |
| 26 | FY2026 | PASS | C2 banner, option "FY2026 (still being reported)", bar label "Still being reported" (`11-fy2026.png`) |
| 27 | Invalid URL params | PASS | `?type=bogus&value=&fy=1999` → first screen, FY2025 |
| 28 | Mobile 375px | PASS (bug #5) | no horizontal overflow (scrollWidth 375), table becomes 25 stacked cards, full-width copy button (`14-`, `15-mobile-*.png`) |
| 29 | Reduced motion | PASS | final figure "$438.62B" shown at once; no animations or transform transitions over 100ms (`16-reduced-motion.png`) |
| 30 | Reduced transparency (emulated through CDP) | PASS | blob opacity 0, no backdrop blur, opaque white glass (`17-reduced-transparency.png`) |
| 31 | Visible focus on every Tab stop (first screen) | PASS | 13 stops, all with an outline or ring |
| 32 | axe-core (light first screen, light results, dark results) | PASS light / 1 issue dark | dark: `label-content-name-mismatch` (bug #6). Contrast came back "incomplete" (text on glass), so I estimated it from pixels |
| 33 | Contrast estimate from rendered pixels | PASS light (lowest 5.0:1) / borderline dark | dark header "USAspending.gov" link about 4.4–4.5:1 (bug #4) |
| 34 | Console errors | PASS | only the expected "Failed to load resource" lines from the forced 502 and offline tests |
| 35 | Functions: GET → 405 | PASS | 405 with `Allow: POST` on both endpoints |
| 36 | Functions: bad input → 400 | PASS | invalid JSON, array body, bad type, missing value, FY 2007/2027/2025.5, NAICS "abc", autocomplete text over 100 characters, missing text: all 400 with plain-language messages; body over 4 KB → 413; 1-character text → 200 `{"results":[]}` |
| 37 | Data accuracy against usaspending.gov | BLOCKED, verify after deploy | upstream unreachable; fixtures are made up |
| 38 | Deploy preview smoke | NOT RUN, verify after deploy | |

### Usability tasks (scripted walk-through, mock data)
- **Task 1 (VA, FY2024, open record):** possible: VA chip → FY2024 → #1 row link opens a new tab. Completed.
- **Task 2 (541512, top company):** possible by typing either the code or the words. Completed.
- **Task 3 (Booz Allen + share):** chip works, top agency and end date are readable, copy link works. Completed. Whether the chip value "BOOZ ALLEN HAMILTON INC." returns data needs the live API.
- **Task 4 (recover from error):** completed (checks 18, 19, 21).

## Bugs

#1 Keyboard focus is lost when a chart bar is used to change the year
Severity: major (accessibility)
Steps: 1. Search Department of Defense, FY2025. 2. Tab to the "FY2023" chart bar and press Enter.
Expected: focus stays on the chart or the FY2023 bar, like the FY select does (Juno §5/§9: "refine action, don't jump").
Actual: results are replaced by skeletons, the focused bar is unmounted, and focus drops to `<body>`. Screen-reader users hear nothing about where they are. The same happens if a chart-bar click leads to an error: the error heading is not focused.
Evidence: `document.activeElement` = BODY after Enter (e2e check "Keyboard Enter on chart bar keeps focus…", `debug.cjs`). Cause: `onPickYear={changeFy}` in `App.tsx` does not keep or move focus.

#2 Awards table has no "Industry (NAICS)" column
Severity: major (spec gap, content)
Steps: 1. Run any search. 2. Look at the Top 25 table.
Expected: content.md §2 lists 7 columns, including "Industry (NAICS)" (code + title). Dana's journey depends on it.
Actual: 6 columns (Contract ID, Company, Agency, Start, End, Total committed). The function does not ask for NAICS either (`AWARD_FIELDS` in `search.mts`), so both Nova and Felix need to change something.
Evidence: `02-results-agency-desktop.png`.

#3 netlify-cli dev cannot run in this environment, so the real Netlify routing is untested
Severity: major (deploy risk, not an app defect)
Steps: 1. `USASPENDING_MOCK=1 npx -y netlify-cli dev --offline --port 8888` 2. Request `/`.
Expected: Vite and the functions are served together.
Actual: the CLI crashes with "fetch failed" in its Edge Functions setup (`edge-functions/proxy.js prepareServer`). So these were **not** verified: `config.path` routing beating the `/*` SPA redirect, the `[[headers]]` rules, and function bundling of `.ts`-extension imports. All of these must be checked on the deploy preview: call `/api/search` with POST and GET, and look at the response headers.
Evidence: `scratchpad/qa/netlify-dev.log`.

#4 Dark mode: the header "USAspending.gov" link is just under 4.5:1 contrast
Severity: minor
Steps: 1. Set the OS to dark mode. 2. Look at the "Data: USAspending.gov" line in the header (13px text on the raw background blobs).
Expected: at least 4.5:1.
Actual: about 4.4–4.5:1 (estimated from pixels; the colour is rgb(77,163,255) over the purple blob). Every other text measured at least 5.0:1.
Evidence: `contrast.cjs` output, `18-dark-company.png`.

#5 Touch targets under 44px on mobile
Severity: minor
Steps: 1. Open at 375px width and run a search.
Expected: touch targets at least 44×44px (interactions §16).
Actual: award-ID links in the mobile cards are 120×18px, the segmented-control buttons are 36px tall, and the header and footer "USAspending.gov" links are 16px tall. The info icons, chips and clear button do get enlarged hit areas, so they are fine.
Evidence: `mobile-small-targets.json`, `15-mobile-results.png`.

#6 The selected chart bar's accessible name does not contain its visible text
Severity: minor
Steps: 1. Run a search; look at the selected (blue) bar. It shows "$438.62B" above it.
Expected: the accessible name includes the visible label (WCAG 2.5.3 Label in Name), so voice-control users can say what they see.
Actual: the name is "FY2025, $438.62 billion committed." axe reports `label-content-name-mismatch` (serious).
Evidence: `axe.cjs`, dark results run.

#7 A negative top-10 row shows "0% of total"
Severity: minor
Steps: 1. Company search (Lockheed). 2. Look at row 10, Department of Justice, -$3.12M.
Expected: something meaningful, e.g. no share, or "<1% (reduction)". Positive rows that small show "<1% of total".
Actual: "0% of total".
Evidence: `18-dark-company.png`.

#8 A missing award internal ID produces a link to a non-award page
Severity: minor
Steps: 1. Get a `/api/search` response where one award's `generated_internal_id` is missing (forced via a route override).
Expected: show the Contract ID as plain text without a link (or "—").
Actual: the link points to `https://www.usaspending.gov/award/` (and "Unknown" is shown as a link).
Evidence: e2e check "Missing fields", `href` = `https://www.usaspending.gov/award/`.

## To verify after deploy (on the deploy preview, not production)
1. Data accuracy: 3 searches (VA FY2025, Booz Allen FY2025, NAICS 541512 FY2025) compared with usaspending.gov/search; record both totals.
2. Confirm the Booz Allen chip value "BOOZ ALLEN HAMILTON INC." matches the autocomplete spelling and returns data.
3. `GET /api/search` → 405; one POST search → 200 with real data; home page loads; security headers present; `/api/*` is not swallowed by the SPA redirect (bug #3).
4. Check the award count meaning (any activity vs. new awards, 002 §3.2) with Grant, against usaspending.gov.

## What went well
The error, retry, no-results and slow-load paths are excellent: plain language, nothing to retype, and focus handled correctly. The keyboard combobox follows the APG pattern closely. URL state and Back/Forward work. The function input validation is thorough and the error messages are friendly. Reduced motion and reduced transparency both work. No console errors.
