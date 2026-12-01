---
name: deploying-to-netlify
description: Configures and deploys the app on Netlify - netlify.toml, build settings, Netlify Functions as an API proxy, redirects, environment variables, deploy previews and the Netlify CLI. Use for any hosting, serverless function, or deployment task in this project.
---

# Deploying to Netlify

## Baseline `netlify.toml`

```toml
[build]
  command = "npm run build"
  publish = "dist"
  functions = "netlify/functions"

[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/:splat"
  status = 200

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## Proxy function pattern (`netlify/functions/<name>.mts`)

```ts
export default async (req: Request) => {
  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });

  // Build the USAspending request from validated input only - never forward raw client bodies.
  const upstream = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_award/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildRequest(body)),
    signal: AbortSignal.timeout(20_000),
  });
  if (!upstream.ok) return Response.json({ error: "Spending data is unavailable right now" }, { status: 502 });

  const data = await upstream.json();
  return Response.json(trim(data), {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=3600" },
  });
};
```
Keep the response trimmed to fields the UI uses.

## CLI
- Local dev with functions: `netlify dev`
- Preview deploy: `netlify deploy` (gives a draft URL)
- Production: `netlify deploy --prod` — **only with the user's approval via the Orchestrator**

## Rules
- Connect the GitHub repo so each branch/PR gets a deploy preview.
- Secrets go in Netlify environment variables (UI or `netlify env:set`), never in the repo. (The USAspending API needs none.)
- Watch free-tier limits: build minutes, function invocations, bandwidth. Say when a change affects them.
- Check current Netlify docs (https://docs.netlify.com) when a setting is unfamiliar; don't guess.
