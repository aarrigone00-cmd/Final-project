// Team page: turn Managed Agents session events into the browser's UiEvent shape, derive the
// conversation status, and answer `open_pull_request` custom tool calls via the GitHub REST API
// (docs/decisions/003-team-page.md). Pure / dependency-injected so it can be tested with fakes.
import type {
  BetaManagedAgentsEventParams,
  BetaManagedAgentsSessionEvent,
} from "@anthropic-ai/sdk/resources/beta/sessions/events";
import { OPEN_PR_TOOL_NAME } from "./team-agents.ts";
import { TEAM } from "./team.generated.ts";

export type SessionEvent = BetaManagedAgentsSessionEvent;

export type UiEvent =
  | { id: string; at: string; kind: "user"; text: string }
  | { id: string; at: string; kind: "agent"; agent: string; text: string }
  | { id: string; at: string; kind: "delegation"; from: string; to: string; text: string }
  | { id: string; at: string; kind: "activity"; agent: string; text: string }
  | { id: string; at: string; kind: "approval"; agent: string; toolUseId: string; text: string; resolved: boolean }
  | { id: string; at: string; kind: "pull_request"; agent: string; url: string; title: string }
  | { id: string; at: string; kind: "status"; text: string };

export type ConversationStatus = "working" | "waiting" | "needs_approval" | "budget_reached" | "ended" | "error";

const PR_OK_PREFIX = "Pull request opened: ";

// ---------------------------------------------------------------- names

/** Persona for a Managed Agents agent name ("Nova (netlify-expert)", a key, or a persona). */
export function personaForAgentName(name: string | null | undefined): string {
  if (!name) return "A teammate";
  const key = /\(([^)]+)\)\s*$/.exec(name)?.[1];
  const lower = name.trim().toLowerCase();
  const m = TEAM.find(
    (t) => t.key === key || t.key === lower || t.persona.toLowerCase() === lower || lower.startsWith(`${t.persona.toLowerCase()} `),
  );
  return m ? m.persona : name.trim();
}

export function personaForKey(key: string): string {
  return TEAM.find((t) => t.key === key)?.persona ?? key;
}

/** session_thread_id -> persona, from `session.thread_created` events plus any extra thread info. */
export function threadNames(events: SessionEvent[], extra: Record<string, string> = {}): Record<string, string> {
  const names: Record<string, string> = {};
  for (const e of events) {
    if (e.type === "session.thread_created") names[e.session_thread_id] = personaForAgentName(e.agent_name);
  }
  for (const [id, agentNameValue] of Object.entries(extra)) names[id] ??= personaForAgentName(agentNameValue);
  return names;
}

function threadIdOf(e: SessionEvent): string | null {
  const tid = (e as { session_thread_id?: unknown }).session_thread_id;
  return typeof tid === "string" && tid ? tid : null;
}

// ---------------------------------------------------------------- text helpers

function textOf(content: ReadonlyArray<{ type: string; text?: unknown }> | undefined): string {
  if (!content) return "";
  return content
    .map((b) => (b.type === "text" && typeof b.text === "string" ? b.text : ""))
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function short(s: string, max = 120): string {
  const one = s.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

function relPath(p: string): string {
  return p.replace(/^\/workspace\/Final-project\/?/, "") || p;
}

/** One plain-language line for a built-in tool call. */
/** Infinitive wording, e.g. "run: git push …", for "Wants to …" / "Was not allowed to …". */
export function toolAction(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case "bash":
      return `run: ${short(str(input.command)) || "a command"}`;
    case "read":
      return `read: ${relPath(str(input.file_path))}`;
    case "write":
      return `write: ${relPath(str(input.file_path))}`;
    case "edit":
      return `edit: ${relPath(str(input.file_path))}`;
    case "glob":
      return `look for files matching: ${short(str(input.pattern))}`;
    case "grep":
      return `search the code for: "${short(str(input.pattern), 60)}"`;
    case "web_search":
      return `search the web for: "${short(str(input.query), 80)}"`;
    case "web_fetch":
      return `open: ${short(str(input.url))}`;
    default:
      return `use: ${name}`;
  }
}

export function summarizeTool(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case "bash":
      return `Ran ${short(str(input.command)) || "a command"}`;
    case "read":
      return `Read ${relPath(str(input.file_path))}`;
    case "write":
      return `Wrote ${relPath(str(input.file_path))}`;
    case "edit":
      return `Edited ${relPath(str(input.file_path))}`;
    case "glob":
      return `Looked for files matching ${short(str(input.pattern))}`;
    case "grep":
      return `Searched the code for "${short(str(input.pattern), 60)}"`;
    case "web_search":
      return `Searched the web for "${short(str(input.query), 80)}"`;
    case "web_fetch":
      return `Opened ${short(str(input.url))}`;
    default:
      return `Used ${name}`;
  }
}

function errorText(e: Extract<SessionEvent, { type: "session.error" }>): string {
  const t = e.error.type;
  if (t.startsWith("repository_")) {
    return "Something went wrong: the agents could not access the GitHub repository. Check that GITHUB_TOKEN is valid and can read and write this repository.";
  }
  if (t === "billing_error") return "Something went wrong: the Anthropic account has a billing problem.";
  if (t === "model_overloaded_error" || t === "model_rate_limited_error") {
    return "The AI service is busy right now; the agent will retry.";
  }
  return "Something went wrong while the agent was working.";
}

// ---------------------------------------------------------------- mapping

export interface MapContext {
  /** Persona of the session's own agent (the primary thread). */
  primary: string;
  /** session_thread_id -> persona for subagent threads. */
  threads: Record<string, string>;
}

/** Maps the full event history (oldest first) to UiEvents. */
export function mapEvents(events: SessionEvent[], ctx: MapContext): UiEvent[] {
  const who = (e: SessionEvent) => {
    const tid = threadIdOf(e);
    return tid ? (ctx.threads[tid] ?? "A teammate") : ctx.primary;
  };
  const confirmed = new Set<string>();
  const prCalls = new Map<string, { title: string; agent: string }>();
  for (const e of events) {
    if (e.type === "user.tool_confirmation") confirmed.add(e.tool_use_id);
    if (e.type === "agent.custom_tool_use" && e.name === OPEN_PR_TOOL_NAME) {
      prCalls.set(e.id, { title: str(e.input.title), agent: who(e) });
    }
  }

  const out: UiEvent[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    const at = e.processed_at ?? new Date().toISOString();
    const id = e.id || `${e.type}-${at}`;
    if (seen.has(id)) continue; // queued + processed copies of a user event share an id
    seen.add(id);
    switch (e.type) {
      case "user.message": {
        const text = textOf(e.content);
        if (text) out.push({ id, at, kind: "user", text });
        break;
      }
      case "agent.message": {
        const text = textOf(e.content);
        if (text) out.push({ id, at, kind: "agent", agent: who(e), text });
        break;
      }
      case "agent.thread_message_sent": {
        const text = textOf(e.content);
        if (text) out.push({ id, at, kind: "delegation", from: who(e), to: personaForAgentName(e.to_agent_name), text });
        break;
      }
      case "agent.thread_message_received": {
        if (e.from_agent_name === "anthropic.advisor") break;
        const text = textOf(e.content);
        if (text) out.push({ id, at, kind: "delegation", from: personaForAgentName(e.from_agent_name), to: who(e), text });
        break;
      }
      case "agent.tool_use":
      case "agent.mcp_tool_use": {
        if (e.evaluated_permission === "ask") {
          const text = `Wants to ${toolAction(e.name, e.input)}`;
          out.push({ id, at, kind: "approval", agent: who(e), toolUseId: e.id, text, resolved: confirmed.has(e.id) });
        } else if (e.evaluated_permission === "deny") {
          out.push({ id, at, kind: "activity", agent: who(e), text: `Was not allowed to ${toolAction(e.name, e.input)}` });
        } else {
          out.push({ id, at, kind: "activity", agent: who(e), text: summarizeTool(e.name, e.input) });
        }
        break;
      }
      case "agent.custom_tool_use": {
        const text = e.name === OPEN_PR_TOOL_NAME ? `Opening a pull request: ${short(str(e.input.title))}` : `Used ${e.name}`;
        out.push({ id, at, kind: "activity", agent: who(e), text });
        break;
      }
      case "user.custom_tool_result": {
        const call = prCalls.get(e.custom_tool_use_id);
        if (!call) break;
        const text = textOf(e.content);
        if (text.startsWith(PR_OK_PREFIX)) {
          out.push({ id, at, kind: "pull_request", agent: call.agent, url: text.slice(PR_OK_PREFIX.length).trim(), title: call.title });
        } else {
          out.push({ id, at, kind: "activity", agent: call.agent, text: short(text, 300) || "Could not open the pull request." });
        }
        break;
      }
      case "user.interrupt":
        out.push({ id, at, kind: "status", text: "Stopped at your request." });
        break;
      case "session.status_running":
        out.push({ id, at, kind: "status", text: "Working…" });
        break;
      case "session.status_idle": {
        const r = e.stop_reason.type;
        if (r === "end_turn") out.push({ id, at, kind: "status", text: "Finished - waiting for you." });
        else if (r === "budget_reached") {
          out.push({ id, at, kind: "status", text: "Budget reached: this conversation hit its spending cap and is paused. Start a new conversation to continue." });
        } else if (r === "retries_exhausted") out.push({ id, at, kind: "status", text: "Stopped after repeated errors. Try sending your message again." });
        else if (r === "refusal") out.push({ id, at, kind: "status", text: "The agent declined to continue with this request." });
        break; // requires_action: approval cards / PR handling cover it
      }
      case "session.status_terminated":
        out.push({ id, at, kind: "status", text: "This conversation has ended. Start a new one to continue." });
        break;
      case "session.error":
        out.push({ id, at, kind: "status", text: errorText(e) });
        break;
      default:
        break;
    }
  }
  return out;
}

/** Only the events after the one with id `after` (all of them if `after` is unknown or empty). */
export function eventsAfter(events: UiEvent[], after: string | null): UiEvent[] {
  if (!after) return events;
  const i = events.findIndex((e) => e.id === after);
  return i < 0 ? events : events.slice(i + 1);
}

/** One copy per event id, preferring the processed copy (queued user events can appear twice). */
export function dedupeEvents(events: SessionEvent[]): SessionEvent[] {
  const at = new Map<string, number>();
  const out: SessionEvent[] = [];
  for (const e of events) {
    const i = e.id ? at.get(e.id) : undefined;
    if (i === undefined) {
      if (e.id) at.set(e.id, out.length);
      out.push(e);
    } else if (!out[i].processed_at && e.processed_at) {
      out[i] = e;
    }
  }
  return out;
}

// ---------------------------------------------------------------- subagent threads

/** What the handler needs to know about one session thread (from `sessions.threads.list`). */
export interface ThreadInfo {
  id: string;
  agentName: string | null;
  advisor: boolean;
  /** null for the primary thread. */
  parentThreadId: string | null;
  status: string;
  archived: boolean;
  updatedAt: string;
}

export const MAX_CHILD_THREADS = 10;
const NOTE_MAX = 300;

function sameText(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/**
 * A specialist's own steps, from its thread's event list: tool calls become `activity`, plain
 * assistant text becomes an `activity` "Note: ...". Skipped because the primary list already
 * shows them: tool calls waiting for approval and custom tool calls (cross-posted to the primary
 * thread), messages to/from other threads (delegations), and a note identical to the report.
 */
export function mapThreadEvents(events: SessionEvent[], persona: string): UiEvent[] {
  const reports = new Set<string>();
  for (const e of events) {
    if (e.type === "agent.thread_message_sent") reports.add(sameText(textOf(e.content)));
  }
  const out: UiEvent[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    if (!e.id || seen.has(e.id)) continue;
    seen.add(e.id);
    const at = e.processed_at ?? new Date().toISOString();
    if (e.type === "agent.tool_use" || e.type === "agent.mcp_tool_use") {
      if (e.evaluated_permission === "ask") continue;
      const text =
        e.evaluated_permission === "deny" ? `Was not allowed to ${toolAction(e.name, e.input)}` : summarizeTool(e.name, e.input);
      out.push({ id: e.id, at, kind: "activity", agent: persona, text });
    } else if (e.type === "agent.message") {
      const text = textOf(e.content);
      if (!text || reports.has(sameText(text))) continue;
      out.push({ id: e.id, at, kind: "activity", agent: persona, text: `Note: ${short(text, NOTE_MAX)}` });
    }
  }
  return out;
}

/**
 * Child threads worth listing events for: not the primary, not advisor consultations, at most the
 * 10 most recently active; finished (archived/terminated) threads last updated before the cursor
 * are skipped because everything in them was already returned.
 */
export function childThreadsToRead(threads: ThreadInfo[], cursor: Cursor | null): ThreadInfo[] {
  return threads
    .filter((t) => t.parentThreadId && !t.advisor)
    .filter((t) => !(cursor && (t.archived || t.status === "terminated") && timeKey(t.updatedAt) < timeKey(cursor.at)))
    .sort((a, b) => (timeKey(b.updatedAt) < timeKey(a.updatedAt) ? -1 : timeKey(b.updatedAt) > timeKey(a.updatedAt) ? 1 : 0))
    .slice(0, MAX_CHILD_THREADS);
}

// ---------------------------------------------------------------- merged timeline + cursor

export interface Cursor {
  at: string;
  id: string;
}

/**
 * Events from several threads are listed at slightly different moments, so a child event can show
 * up after a newer primary event was already returned. The cursor therefore trails the newest
 * event by this much; the browser de-duplicates by id, so the re-sent tail is harmless.
 */
export const CURSOR_LAG_MS = 5_000;
const CURSOR_PREFIX = "c1.";

/** Sortable key for an ISO timestamp, keeping sub-millisecond digits. */
export function timeKey(at: string): string {
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) return at;
  const frac = (/\.(\d+)/.exec(at)?.[1] ?? "").slice(0, 9).padEnd(9, "0");
  return `${new Date(ms).toISOString().slice(0, 19)}.${frac}`;
}

export function compareEvents(a: { at: string; id: string }, b: { at: string; id: string }): number {
  const ka = timeKey(a.at);
  const kb = timeKey(b.at);
  if (ka !== kb) return ka < kb ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function encodeCursor(c: Cursor): string {
  return CURSOR_PREFIX + Buffer.from(`${c.at}|${c.id}`, "utf8").toString("base64url");
}

/** null for anything that isn't a cursor from encodeCursor (e.g. a plain event id from older clients). */
export function decodeCursor(s: string | null): Cursor | null {
  if (!s || !s.startsWith(CURSOR_PREFIX)) return null;
  const raw = Buffer.from(s.slice(CURSOR_PREFIX.length), "base64url").toString("utf8");
  const bar = raw.indexOf("|");
  if (bar < 0) return null;
  const at = raw.slice(0, bar);
  if (!Number.isFinite(Date.parse(at))) return null;
  return { at, id: raw.slice(bar + 1) };
}

/** All sources in time order (processed_at, then id); the first copy of an id wins. */
export function mergeTimeline(sources: UiEvent[][]): UiEvent[] {
  const seen = new Set<string>();
  const out: UiEvent[] = [];
  for (const list of sources) {
    for (const e of list) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      out.push(e);
    }
  }
  return out.sort(compareEvents);
}

/**
 * Events strictly after `after` plus the next cursor. `after` may be a cursor (new clients) or a
 * plain event id (older clients: everything after that event in the merged list). Events not yet
 * processed (`queued` ids, timestamped "now") are always included and never move the cursor.
 */
export function pageAfter(all: UiEvent[], after: string | null, queued: ReadonlySet<string> = new Set()): { events: UiEvent[]; cursor: string | null } {
  const cur = decodeCursor(after);
  let events: UiEvent[];
  if (cur) events = all.filter((e) => queued.has(e.id) || compareEvents(e, cur) > 0);
  else events = eventsAfter(all, after);

  let newest: string | null = null;
  for (const e of all) if (!queued.has(e.id) && (newest === null || timeKey(e.at) > timeKey(newest))) newest = e.at;
  let next: Cursor | null = cur;
  if (newest !== null) {
    const boundary: Cursor = { at: new Date(Date.parse(newest) - CURSOR_LAG_MS).toISOString(), id: "" };
    if (!next || compareEvents(boundary, next) > 0) next = boundary;
  }
  return { events, cursor: next ? encodeCursor(next) : after };
}

// ---------------------------------------------------------------- status

export function deriveStatus(sessionStatus: string, events: SessionEvent[]): ConversationStatus {
  let lastIdle: Extract<SessionEvent, { type: "session.status_idle" }> | null = null;
  let lastError = false;
  for (const e of events) {
    if (e.type === "session.status_idle") lastIdle = e;
    if (e.type === "session.error") lastError = true;
    if (e.type === "session.status_running") lastError = false;
  }
  if (sessionStatus === "terminated") return lastError ? "error" : "ended";
  if (sessionStatus === "running" || sessionStatus === "rescheduling") return "working";
  const reason = lastIdle?.stop_reason.type;
  if (reason === "budget_reached") return "budget_reached";
  if (reason === "retries_exhausted") return "error";
  if (reason === "requires_action") {
    const confirmed = new Set(events.flatMap((e) => (e.type === "user.tool_confirmation" ? [e.tool_use_id] : [])));
    const needsYou = events.some(
      (e) => (e.type === "agent.tool_use" || e.type === "agent.mcp_tool_use") && e.evaluated_permission === "ask" && !confirmed.has(e.id),
    );
    // Otherwise it waits on a custom tool result that this request is answering.
    return needsYou ? "needs_approval" : "working";
  }
  return "waiting";
}

/** Dollars from a `{ amount: "<cents>", currency }` list cost; 0 when absent. */
export function costUsd(listCost: { amount: string } | null | undefined, events: SessionEvent[]): number {
  let amount = listCost?.amount;
  if (amount == null) {
    for (const e of events) if (e.type === "session.usage" && e.usage.list_cost) amount = e.usage.list_cost.amount;
  }
  const cents = Number(amount);
  return Number.isFinite(cents) ? Math.round(cents) / 100 : 0;
}

// ---------------------------------------------------------------- pull requests

type CustomToolUse = Extract<SessionEvent, { type: "agent.custom_tool_use" }>;

/** Custom tool calls that have no `user.custom_tool_result` yet. */
export function pendingCustomToolUses(events: SessionEvent[]): CustomToolUse[] {
  const answered = new Set<string>();
  for (const e of events) if (e.type === "user.custom_tool_result") answered.add(e.custom_tool_use_id);
  const seen = new Set<string>();
  return events.filter((e): e is CustomToolUse => {
    if (e.type !== "agent.custom_tool_use" || answered.has(e.id) || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface PrRequest {
  repo: string;
  token: string;
  persona: string;
  input: Record<string, unknown>;
  fetch: FetchLike;
}

export interface PrOutcome {
  ok: boolean;
  text: string;
}

const BRANCH_RE = /^[A-Za-z0-9._/-]{1,100}$/;

export async function openPullRequest(req: PrRequest): Promise<PrOutcome> {
  const branch = str(req.input.branch).trim();
  const title = str(req.input.title).trim();
  const body = str(req.input.body);
  if (!BRANCH_RE.test(branch)) {
    return { ok: false, text: "Pull request not opened: the branch name must be 1-100 characters using only letters, numbers, '.', '_', '/' and '-'." };
  }
  if (/^(main|master)$/i.test(branch) || /^refs\/heads\/(main|master)$/i.test(branch)) {
    return { ok: false, text: "Pull request not opened: changes must come from a team/<short-description> branch, never main or master." };
  }
  if (!title) return { ok: false, text: "Pull request not opened: a title is required." };

  const headers = {
    Authorization: `Bearer ${req.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "contract-lens-team",
    "Content-Type": "application/json",
  };
  const api = `https://api.github.com/repos/${req.repo}`;
  try {
    const res = await req.fetch(`${api}/pulls`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        head: branch,
        base: "main",
        title: title.slice(0, 256),
        body: `${body.slice(0, 60_000)}\n\n---\n_Opened by ${req.persona} from the Contract Lens team page_`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status === 201) {
      const pr = (await res.json()) as { html_url?: string };
      if (pr.html_url) return { ok: true, text: `${PR_OK_PREFIX}${pr.html_url}` };
      return { ok: false, text: "Pull request may have been opened, but GitHub did not return its address." };
    }
    const detail = await res.json().catch(() => ({}) as Record<string, unknown>);
    const messages = githubMessages(detail);
    if (res.status === 422 && messages.some((m) => /already exists/i.test(m))) {
      const owner = req.repo.split("/")[0];
      const list = await req.fetch(`${api}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (list.ok) {
        const prs = (await list.json()) as Array<{ html_url?: string }>;
        if (prs[0]?.html_url) return { ok: true, text: `${PR_OK_PREFIX}${prs[0].html_url}` };
      }
      return { ok: false, text: "Pull request not opened: GitHub says one already exists for this branch, but it could not be found." };
    }
    if (res.status === 422 && messages.some((m) => /no commits between/i.test(m))) {
      return { ok: false, text: `Pull request not opened: branch ${branch} has no commits that differ from main. Commit and push first.` };
    }
    if (res.status === 422) {
      return { ok: false, text: `Pull request not opened: GitHub rejected it (${messages.join("; ") || "validation failed"}). Check that ${branch} was pushed.` };
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return { ok: false, text: `Pull request not opened: GitHub refused access (${res.status}). The site's GITHUB_TOKEN may be missing pull request permission.` };
    }
    return { ok: false, text: `Pull request not opened: GitHub returned an error (${res.status}). Try again later.` };
  } catch {
    return { ok: false, text: "Pull request not opened: GitHub did not respond in time. Try again." };
  }
}

function githubMessages(detail: unknown): string[] {
  const d = detail as { message?: unknown; errors?: Array<{ message?: unknown }> };
  const out: string[] = [];
  if (Array.isArray(d?.errors)) for (const e of d.errors) if (typeof e?.message === "string") out.push(e.message);
  if (typeof d?.message === "string" && !out.length) out.push(d.message);
  return out;
}

export interface AnswerDeps {
  repo: string;
  token: string;
  fetch: FetchLike;
  /** Sends events; must throw an error carrying `status` on API errors. Returns echoed events. */
  send(events: BetaManagedAgentsEventParams[]): Promise<SessionEvent[]>;
  personaFor(e: CustomToolUse): string;
  hasTime(): boolean;
}

/**
 * Answers pending custom tool calls (from any thread - cross-posted calls are answered by their
 * event id). Race-safe: a second poll that loses gets GitHub's "already exists" (resolved to the
 * same URL) and a 400 "already answered" from the API, which is ignored.
 * Returns the echoed result events so the caller can include them in this response.
 */
export async function answerCustomToolUses(pending: CustomToolUse[], deps: AnswerDeps): Promise<SessionEvent[]> {
  const echoed: SessionEvent[] = [];
  for (const call of pending.slice(0, 3)) {
    if (!deps.hasTime()) break;
    const outcome: PrOutcome =
      call.name === OPEN_PR_TOOL_NAME
        ? await openPullRequest({ repo: deps.repo, token: deps.token, persona: deps.personaFor(call), input: call.input, fetch: deps.fetch })
        : { ok: false, text: `The tool ${call.name} is not available here.` };
    try {
      const sent = await deps.send([
        {
          type: "user.custom_tool_result",
          custom_tool_use_id: call.id,
          content: [{ type: "text", text: outcome.text }],
          is_error: !outcome.ok,
        },
      ]);
      echoed.push(...sent);
    } catch (err) {
      const status = (err as { status?: unknown })?.status;
      if (status !== 400 && status !== 409) throw err; // 400/409: another poll already answered it
    }
  }
  return echoed;
}
