# 003 — Team page: talk to the agents from the app

Status: accepted

## Context
The user wants a page inside Contract Lens where they can chat with Atlas (who
delegates to the specialists) or with one specialist directly, and ask them to
change the app. Netlify functions run for ~10 seconds, far too short for an agent
that edits code, so the agents run on **Anthropic Managed Agents** (Anthropic
hosts the agent loop and a sandbox container per conversation). Netlify only
proxies short calls. The user chose: **password protection** and **changes as
pull requests** (never pushed to `main`).

## Decision

```
Browser /team  ──(cookie)──►  Netlify functions /api/team/*  ──►  Anthropic Managed Agents API
                                    │                                 (session container: repo cloned at
                                    │                                  /workspace/Final-project, git push
                                    ├──► Netlify Blobs (agent IDs,     via Anthropic's git proxy)
                                    │    conversation list)
                                    └──► GitHub REST API (create PR when an agent calls open_pull_request)
```

### Secrets (Netlify environment variables — never in the repo or browser)
| Name | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Managed Agents API |
| `GITHUB_TOKEN` | Fine-grained token, this repo only: Contents read/write, Pull requests read/write. Used for the session's repo resource and to open PRs. |
| `TEAM_PASSWORD` | The page password |
| `TEAM_BUDGET_USD` | Optional per-conversation spend cap, default `10` |
| `GITHUB_REPO` | Optional, default `aarrigone00-cmd/Final-project` |

If any required secret is missing, every `/api/team/*` call returns 503 with a plain message naming the missing variable (not its value).

### Agents (single source of truth: `.claude/agents/*.md`)
- `scripts/generate-team.mjs` runs before the build (`npm run build` = generate → tsc → vite). It reads each `.claude/agents/*.md`, parses frontmatter (`name`, `description`) and body, and writes `netlify/functions/_lib/team.generated.ts` exporting `TEAM: { key, persona, role, description, system }[]` (persona = the name in "You are X —", role = text after the dash). The generated file is committed too (so functions work even if generation is skipped) and regenerated each build.
- Each Managed Agent's `system` = the `.md` body + this shared suffix (`HOSTED_SUFFIX`):
  - You run in a hosted sandbox. The repository is at `/workspace/Final-project` (checked out from `main`). The project skills from `.claude/skills/` are available. Read your knowledge folder `agents/<key>/knowledge/` before each task.
  - Making changes: create a branch named `team/<short-description>`, commit with a clear message, run `npm ci && npm run build` and fix errors, `git push -u origin <branch>`, then call the `open_pull_request` tool. **Never push to `main`.** Only the agent that made the commits opens the PR (Atlas, when coordinating).
  - Explain in plain language; the user is a federal contracts expert, not a developer.
- Models: all `claude-opus-5-5`.
- Tools on every agent: `agent_toolset_20260401` with `default_config: { enabled: true, permission_policy: { type: "auto" } }`; `web_search`/`web_fetch` enabled with `allowed_domains` = the environment's allowed hosts below; plus the custom tool:
  ```json
  { "type": "custom", "name": "open_pull_request",
    "description": "Open a GitHub pull request from a branch you already pushed to the repository. Use after pushing your commits. Never use main as the branch.",
    "input_schema": { "type": "object", "additionalProperties": false, "required": ["branch","title","body"],
      "properties": { "branch": {"type":"string"}, "title": {"type":"string"}, "body": {"type":"string","description":"Plain-language summary of what changed and how to check it"} } } }
  ```
- Atlas (`orchestrator`) additionally gets `multiagent: { type: "multiagent_20261001", subagents: { type: "enabled", predefined_agents: [<9 specialist IDs>], inline_agents: { type: "disabled" } }, workflows: { type: "disabled" } }`. Workflows are off to keep cost predictable. Specialists have no `multiagent`. Add to Atlas's system: "Delegate each specialist task with a self-contained brief including file paths; subagents share the filesystem but not your conversation. You open the pull request once the work is verified."
- Environment (one, cloud): `networking: { type: "limited", allow_package_managers: true, allow_mcp_servers: false, allowed_hosts: ["api.usaspending.gov","www.usaspending.gov","docs.netlify.com","21st.dev","reactbits.dev","github.com","raw.githubusercontent.com"] }`.

### Setup (`POST /api/team/setup`, password required)
Idempotent: reads `team-config` from Netlify Blobs store `team` (`{ environmentId, agents: { [key]: { id, version } } }`). Creates what's missing, updates what exists (`agents.update` with the new config — check the SDK for the required `version` field), specialists first in parallel, then Atlas. Saves after each step, so if the 10-second limit is hit a second click resumes. Returns `{ ready: boolean, agents: [...] }`.

### API (all under `/api/team/`, JSON, password cookie required except `login`)
| Method & path | Body / query | Response |
|---|---|---|
| `POST login` | `{ password }` | 204 + `Set-Cookie: team_auth=<HMAC-SHA256(TEAM_PASSWORD, "contract-lens-team-v1") hex>; HttpOnly; Secure; SameSite=Strict; Path=/api/team; Max-Age=2592000`. Constant-time compare. 401 on mismatch. |
| `POST logout` | — | 204, clears cookie |
| `GET status` | — | `{ configured: {anthropic, github, password}, ready, agents: [{ key, persona, role, description }] }` |
| `POST setup` | — | see above |
| `GET conversations` | — | `{ conversations: [{ id, agentKey, title, createdAt }] }` newest first (Blobs key `conversations`, max 50) |
| `POST conversations` | `{ agentKey }` | Creates a session: `agent: { type:"agent", id, version }`, `environment_id`, `title`, `budget: { type:"limit", max_list_cost: { amount: String(TEAM_BUDGET_USD*100), currency:"USD" } }`, `resources: [{ type:"github_repository", url, authorization_token: GITHUB_TOKEN, mount_path:"/workspace/Final-project", checkout:{type:"branch",name:"main"} }]`. Saves to the list. → `{ id }` |
| `POST conversations/:id/messages` | `{ text }` (1–8000 chars) | sends `user.message` → 202 |
| `GET conversations/:id/events` | `?after=<cursor or eventId>` | Lists all session events (page through) plus the specialists' own thread events (below), **handles pending `open_pull_request` calls** (below), returns `{ status, costUsd, events: UiEvent[], cursor }` with only events after `after` |
| `POST conversations/:id/confirm` | `{ toolUseId, allow }` | sends `user.tool_confirmation` (`allow`/`deny`) |
| `POST conversations/:id/stop` | — | sends `user.interrupt` |

`UiEvent` (the only shape the browser sees):
```ts
type UiEvent =
  | { id: string; at: string; kind: "user"; text: string }
  | { id: string; at: string; kind: "agent"; agent: string; text: string }        // agent.message (agent = persona of the thread's agent; Atlas on primary)
  | { id: string; at: string; kind: "delegation"; from: string; to: string; text: string } // agent.thread_message_sent / _received on primary
  | { id: string; at: string; kind: "activity"; agent: string; text: string }      // agent.tool_use summarized: "Edited src/App.tsx", "Ran npm run build", "Read docs/…"
  | { id: string; at: string; kind: "approval"; agent: string; toolUseId: string; text: string; resolved: boolean } // evaluated_permission === "ask"
  | { id: string; at: string; kind: "pull_request"; agent: string; url: string; title: string }
  | { id: string; at: string; kind: "status"; text: string }                       // idle/running/budget_reached/error, plain language
```
`status`: `"working" | "waiting" | "needs_approval" | "budget_reached" | "ended" | "error"`. `costUsd` from `session.usage.list_cost` if present.

### Specialists' steps and the events cursor (inside `GET events`)
The session's own event list only shows a condensed view of subagents, so each poll also lists the session's threads and, in parallel, the events of up to 10 most recently active child threads (advisor threads skipped; archived/terminated threads last updated before the cursor skipped). From a child thread: `agent.tool_use` / `agent.mcp_tool_use` become `activity` for that thread's persona ("Was not allowed to: …" when denied); `agent.message` becomes `activity` "Note: …" (≤300 chars), skipped when it matches the report sent to Atlas. Approval-pending calls, custom tool calls and cross-thread messages are not repeated (they already reach the primary list). If listing threads fails, the primary list is returned alone.

All events are merged in time order (`processed_at`, then id). `cursor` is an opaque string (`c1.` + base64url of `timestamp|id`); send it back as `after` and get only events strictly after it. It trails the newest event by 5 seconds, because thread lists are read at slightly different moments and a child event can appear late; the browser de-duplicates by id, so the re-sent tail is harmless. Events not yet processed (no timestamp) are always included. A plain event id in `after` (older clients) still works: everything after that event in the merged list.

### Opening pull requests (inside `GET events`)
For each `agent.custom_tool_use` named `open_pull_request` with no matching `user.custom_tool_result` yet:
1. Reject `branch` of `main`/`master` or not matching `^[A-Za-z0-9._/-]{1,100}$` → result text explains why.
2. `POST https://api.github.com/repos/{repo}/pulls` `{ head: branch, base: "main", title, body: body + "\n\n---\n_Opened by <persona> from the Contract Lens team page_" }` with `Authorization: Bearer GITHUB_TOKEN`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `User-Agent: contract-lens-team`.
3. On 422 "already exists", look up the open PR for `head=owner:branch` and return its URL.
4. Send `user.custom_tool_result` with `custom_tool_use_id` = the event id and text `Pull request opened: <url>` (or the error). If sending returns 400 because it was already answered, ignore (two browser polls can race).

### Page (`/team`)
- `src/main.tsx` renders `TeamPage` when `location.pathname` starts with `/team`, else the existing app. Header link "Team" only appears on `/team` (the public app does not advertise it).
- Login screen (password) → if not `ready`, a "Set up the team" button showing progress → main view.
- Layout: left rail = agent picker (Atlas first, highlighted as "Team lead — brings in the others"; then the 9 specialists with persona, role) and recent conversations; main = chat.
- Chat: user bubbles; agent bubbles labelled with persona + role color; delegation lines ("Atlas → Grant: …", collapsed to one line, expandable); activity lines small and muted, grouped; approval cards with Allow / Deny; PR cards with "Open pull request on GitHub" link and a note "Merge it on GitHub; Netlify shows a preview first"; a status bar (Working… with a stop button, Waiting for you, Needs your approval, Budget reached) and the conversation cost.
- Polling: every 2s while `working`/`needs_approval`, every 10s otherwise; stop when the tab is hidden.
- Markdown in agent messages: render paragraphs, lists, inline code, code blocks, links (safe: no raw HTML).
- Same glass design system (Lumen's tokens), accessible, mobile-friendly (rail becomes a drawer).

## Consequences
- Costs money per conversation (model tokens + sandbox time), capped by `TEAM_BUDGET_USD`.
- Managed Agents is in beta; API shapes may change.
- The repo token grants write access to this repo only; it never reaches the browser or the agent sandbox (Anthropic's git proxy injects it).
- Agents see `main` at conversation start; a new conversation is needed to pick up merged changes and updated skills.
- Anyone with the password can spend the budget and open PRs; nobody can merge without the user.
