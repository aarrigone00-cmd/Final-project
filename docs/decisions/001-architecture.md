# 001 — Architecture for the first draft

Status: accepted

## Context
The user wants a first-draft, one-page app on USAspending.gov data. The user will
deploy manually from `main` on Netlify, so the repo must build there with zero
manual configuration beyond connecting it. Felix (frontend) and Nova (Netlify
Functions) need to build in parallel without editing the same files.
How each app endpoint maps to USAspending.gov is recorded by Quinn in
`docs/decisions/002`.

Version 1 scope: one page; search by agency, recipient or NAICS with
autocomplete; fiscal-year selector; summary figures; amount-by-FY chart;
top-10 breakdown; top-25 awards table with links out to usaspending.gov.
Contracts only (award types A, B, C, D). Glassmorphic look.

## Decision

### Shape
```
Browser: React 18 + Vite + TS + Tailwind v4 (one page, no router)
   |  POST /api/autocomplete   POST /api/search
   v
Netlify Functions (.mts, Node built-ins only): validate -> call upstream -> trim -> cache headers
   |  (or read netlify/functions/_fixtures/*.json when USASPENDING_MOCK=1)
   v
api.usaspending.gov/api/v2/...  (public, no key)
```

### Stack
- React 18, Vite, TypeScript, Tailwind CSS v4 via `@tailwindcss/vite` (no
  `tailwind.config.js`; theme lives in CSS with `@theme`).
- Charts: hand-built SVG/CSS bars. No chart library.
- No router, no state library, no UI kit. Plain `fetch`.
- Glassmorphic components are hand-built with Tailwind (`backdrop-blur`,
  translucent backgrounds, soft borders). 21st.dev and reactbits.dev are blocked
  from this build environment, so nothing is copied or installed from them.
- Functions: Node 18+ built-ins only (global `fetch`, `Request`, `Response`).
  Zero runtime npm dependencies in functions.

### App API contract (fixed)
`POST /api/autocomplete`
- in: `{"type":"agency"|"recipient"|"naics","text":string}`
- out: `{"results":[{"id","label","sublabel"?}]}`

`POST /api/search`
- in: `{"type","value","label","fy"}` (`value` = the `id` chosen from autocomplete)
- out:
  ```
  {"summary":{"totalObligated","awardCount","averageAward"},
   "byYear":[{"fy","amount"}],
   "top":{"kind":"recipient"|"agency","items":[{"name","amount"}]},   // up to 10
   "awards":[{"id","internalId","recipient","agency","amount","startDate","endDate","description","naicsCode","naicsDescription"}], // up to 25
   "asOf"}
  ```
- `top.kind` is `"recipient"` when searching by agency or NAICS, `"agency"` when
  searching by recipient.
- Award link out: `https://www.usaspending.gov/award/<internalId>`. `internalId` is
  `string | null`: null (never `""`) when USAspending has no internal id; then show no link.
- `naicsCode` / `naicsDescription` are `string | null` (the award's NAICS, e.g.
  `"541512"` / `"COMPUTER SYSTEMS DESIGN SERVICES"`); null when USAspending has none.
- Errors: HTTP 4xx/5xx with `{"error":"<plain-language message>"}`. The
  frontend shows `error` text as-is.
- Upstream endpoint per function: see `docs/decisions/002` (Quinn).

### File ownership (no one edits the other's files)
| Owner | Files |
|---|---|
| Felix | `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/**` |
| Nova  | `netlify.toml`, `netlify/functions/**` |
| Archer / Quinn | `docs/decisions/**` |

- Shared API types live in `src/lib/types.ts` (Felix, source of truth).
  Nova keeps a minimal copy in `netlify/functions/_lib/types.ts`. If the contract
  changes, it changes here first, then in both files.
- Felix's `tsconfig` covers `src/` only (exclude `netlify/`); Netlify bundles the
  `.mts` functions itself with esbuild.
- If Nova needs a dev dependency or script in `package.json`, Nova asks Felix.

### Function conventions (Nova)
- One file per endpoint: `netlify/functions/autocomplete.mts`,
  `netlify/functions/search.mts`.
- Shape: `export default async (req: Request) => Response` plus
  `export const config = { path: "/api/autocomplete" }` (resp. `/api/search`).
  The `path` config does the routing, so `netlify.toml` needs no `/api/*` redirect.
- Shared helpers in `netlify/functions/_lib/` (input validation, upstream fetch
  with timeout, JSON/error responses, mock loader). Underscore folders are not
  deployed as functions.
- Successful responses send `Cache-Control: public, max-age=300` (data updates
  daily at most); errors are not cached.

### Local dev and testing (USAspending is blocked from this environment)
- `USASPENDING_MOCK=1` makes functions answer from
  `netlify/functions/_fixtures/*.json` (e.g. `autocomplete-agency.json`,
  `autocomplete-recipient.json`, `autocomplete-naics.json`, `search.json`)
  instead of calling upstream. Fixtures must match the app API contract above.
- Full stack locally: `USASPENDING_MOCK=1 netlify dev` (serves Vite and functions
  together on one port; `/api/*` works).
- Frontend-only: `npm run dev` (Vite). Felix may add a Vite `server.proxy` for
  `/api` to the `netlify dev` port, but must not invent a second mock layer.
- Production never sets `USASPENDING_MOCK`.

### Netlify build (in `netlify.toml`, Nova)
```
[build]
  command   = "npm run build"
  publish   = "dist"
[functions]
  directory = "netlify/functions"
[build.environment]
  NODE_VERSION = "20"
```
`npm run build` = `tsc -b && vite build` (or `vite build`), outputting to `dist/`.

### Folder layout
```
/
  netlify.toml                 (Nova)
  package.json, vite.config.ts, tsconfig*.json, index.html   (Felix)
  src/
    main.tsx, App.tsx
    components/                SearchBar, FySelector, SummaryCards, YearChart, TopList, AwardsTable, GlassCard
    lib/                       types.ts, api.ts (fetch wrappers), format.ts (money/dates)
    styles/                    index.css (Tailwind import + @theme)
  netlify/functions/
    autocomplete.mts, search.mts
    _lib/                      types.ts, http.ts, usaspending.ts, mock.ts
    _fixtures/                 *.json
  docs/decisions/, docs/design/, docs/qa/
```

## Later (not in version 1)
- Grants, loans, IDVs-only views and other award types beyond contracts.
- Multiple filters at once (e.g. agency AND NAICS), date ranges other than FY.
- Shareable URLs / router, saved searches, CSV export.
- Pagination beyond top 25; award detail page inside the app.
- Maps (place of performance), sub-awards, PSC search.
- Netlify Blobs or edge caching beyond `Cache-Control`; rate limiting.
- Component libraries (21st.dev, React Bits) if network access opens up.
- Automated tests beyond a basic smoke check; analytics.

## Consequences
- No chart library: smallest bundle and full control of the glass look; we hand-build axes and labels.
- `config.path` routing: no redirect rules to maintain; requires Netlify's current Functions runtime (default).
- Duplicated types: a small drift risk, accepted to keep functions free of build coupling to `src/`.
- Mock fixtures: work proceeds offline, but real upstream behavior is only verified after deploy.
- Hand-built glass components: no external dependency, but more styling work for Felix.
- Strict file ownership: parallel work without merge conflicts; `package.json` changes route through Felix.
