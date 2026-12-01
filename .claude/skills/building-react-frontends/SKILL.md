---
name: building-react-frontends
description: Builds the React + Vite + TypeScript + Tailwind frontend from UX and UI specs, installs and adapts 21st.dev and React Bits components, implements micro-interactions, and calls Netlify Functions. Use when writing or changing frontend code for the federal-spending app.
---

# Building React frontends

## Setup (first build only, if no app exists)
```bash
npm create vite@latest . -- --template react-ts
npm install
npm install -D tailwindcss @tailwindcss/vite
```
Follow the current Tailwind + Vite install guide for config. Then install components with the command shown on each 21st.dev or React Bits page (choose TS + Tailwind variants).

## Workflow
1. Read the screen spec in `docs/design/` and the API contract in `docs/decisions/`.
2. Build components in `src/components/`, screens in `src/pages/`, API calls in `src/lib/api.ts`.
3. Implement every state in the spec: default, hover, focus, loading, empty, error.
4. Run `npm run build` and fix all errors.
5. Run locally with `netlify dev` and click through the journey.

## API calls
Call only the app's own functions (`/api/...`), never usaspending.gov directly from the browser:
```ts
export async function searchAwards(params: SearchParams) {
  const res = await fetch("/api/search-awards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error((await res.json()).error ?? "Something went wrong");
  return res.json();
}
```

## Formatting
- Currency: `Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact" })` for totals; full amounts in tables and tooltips.
- Fiscal year label: "FY2026".
- Numbers: `tabular-nums` class.

## Quality bar
- Semantic HTML, labelled inputs, visible focus rings, `aria-live` for results.
- Respect `prefers-reduced-motion` and `prefers-reduced-transparency`.
- Animate only `transform` and `opacity`.
- No hard-coded colors outside the design tokens.
