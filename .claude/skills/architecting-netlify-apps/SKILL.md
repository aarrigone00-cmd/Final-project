---
name: architecting-netlify-apps
description: Designs the structure, stack, scope and data flow for the USAspending proof-of-concept hosted on Netlify, and records architecture decisions. Use when deciding how parts of the app fit together, what to build first, or how data moves between browser, Netlify Functions and the USAspending API.
---

# Architecting the Netlify app

## Default architecture (change only with a recorded reason)

```
Browser (React + Vite + Tailwind)
   │  fetch /api/<name>
   ▼
Netlify Function (proxy: validate input, call API, trim + cache response)
   │  POST/GET https://api.usaspending.gov/api/v2/...
   ▼
USAspending.gov API (public, no key)
```

- **Frontend:** React + Vite + TypeScript + Tailwind CSS. This matches 21st.dev and React Bits components (both React/Tailwind).
- **Backend:** Netlify Functions only. No database for the proof of concept.
- **Routing:** `/api/*` → functions via `netlify.toml` redirects.
- **Caching:** cache function responses briefly (spending data updates daily at most).

## Default project layout
```
/                 netlify.toml, package.json, vite config
/src              React app (components/, pages/, lib/, styles/)
/netlify/functions  one file per API capability
/docs/decisions   architecture decision records
/docs/design      UX and UI specs
```

## Scoping rules
- Version 1 = one search flow (agency, recipient or NAICS) → results table → totals by fiscal year → link out to award on usaspending.gov.
- Anything else goes in a "Later" list in the decision record.

## Decision records
Write each decision to `docs/decisions/NNN-<slug>.md`:
```
# NNN — <title>
Status: proposed | accepted
Context: <why a decision is needed>
Decision: <what we chose>
Consequences: <trade-offs, one line each>
```

## Checklist before handing off
- [ ] Data shape of each function's input and output written down
- [ ] Which API endpoint each function calls (confirmed with Quinn)
- [ ] Folder layout agreed
- [ ] Scope and "Later" list written
