// Team page API router: /api/team/* (docs/decisions/003-team-page.md "API").
// All dependencies are injected so the whole flow can be tested without network access.
import {
  checkEnv,
  isAuthed,
  loginCookie,
  logoutCookie,
  missingEnvMessage,
  passwordMatches,
  type TeamEnv,
} from "./team-auth.ts";
import { MOUNT_PATH, publicAgents, runSetup, teamReady } from "./team-agents.ts";
import type { TeamApi } from "./team-anthropic.ts";
import {
  answerCustomToolUses,
  costUsd,
  deriveStatus,
  childThreadsToRead,
  decodeCursor,
  dedupeEvents,
  mapEvents,
  mapThreadEvents,
  mergeTimeline,
  pageAfter,
  pendingCustomToolUses,
  personaForAgentName,
  personaForKey,
  threadNames,
  type FetchLike,
  type SessionEvent,
  type ThreadInfo,
  type UiEvent,
} from "./team-events.ts";
import {
  listConversations,
  loadConfig,
  saveConfig,
  updateConversations,
  type BlobStore,
  type Conversation,
} from "./team-store.ts";
import { TEAM } from "./team.generated.ts";

export interface HandlerDeps {
  env: Record<string, string | undefined>;
  store: () => BlobStore;
  api: (anthropicKey: string) => TeamApi;
  fetch: FetchLike;
  now?: () => number;
  /** Delay after a wrong password (slows guessing). */
  failDelayMs?: number;
}

const TIME_BUDGET_MS = 7_000; // stay well inside Netlify's ~10s function limit
// Setup writes (create/update) can take seconds each: only start one in the first 4.5s, and
// cap every call so it ends by 8.5s. Whatever is left resumes on the next click.
const SETUP_START_BUDGET_MS = 4_500;
const SETUP_DEADLINE_MS = 8_500;
const SETUP_MAX_CALL_MS = 6_000;
const MAX_BODY_BYTES = 64_000;
const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const NO_STORE = { "Cache-Control": "no-store" };

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers: { ...NO_STORE, ...headers } });
}

function error(status: number, message: string, extra: Record<string, unknown> = {}): Response {
  return json({ error: message, ...extra }, status);
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "That message is too long.");
  if (!text.trim()) return {};
  try {
    const body = JSON.parse(text) as unknown;
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // fall through
  }
  throw new HttpError(400, "The request could not be read. Please try again.");
}

function requireMethod(req: Request, method: string) {
  if (req.method !== method) throw new HttpError(405, `This address only accepts ${method} requests.`);
}

export async function handleTeamRequest(req: Request, deps: HandlerDeps): Promise<Response> {
  const now = deps.now ?? Date.now;
  const started = now();
  const hasTime = () => now() - started < TIME_BUDGET_MS;

  const check = checkEnv(deps.env);
  if (!check.env) {
    return error(503, missingEnvMessage(check.missing), { missing: check.missing, configured: check.configured });
  }
  const env = check.env;

  const path = new URL(req.url).pathname.replace(/^\/api\/team\/?/, "").replace(/\/+$/, "");
  const parts = path ? path.split("/") : [];

  try {
    if (parts[0] === "login" && parts.length === 1) {
      requireMethod(req, "POST");
      const body = await readBody(req);
      if (!passwordMatches(body.password, env.password)) {
        if (deps.failDelayMs !== 0) await new Promise((r) => setTimeout(r, deps.failDelayMs ?? 400));
        return error(401, "That password is not right.");
      }
      return empty(204, { "Set-Cookie": loginCookie(env.password) });
    }
    if (parts[0] === "logout" && parts.length === 1) {
      requireMethod(req, "POST");
      return empty(204, { "Set-Cookie": logoutCookie() });
    }

    if (!isAuthed(req.headers.get("cookie"), env.password)) {
      return error(401, "Please sign in to the Team page first.");
    }

    if (parts[0] === "status" && parts.length === 1) {
      requireMethod(req, "GET");
      const cfg = await loadConfig(deps.store());
      return json({ configured: check.configured, ready: teamReady(cfg), agents: publicAgents(cfg) });
    }

    if (parts[0] === "setup" && parts.length === 1) {
      requireMethod(req, "POST");
      const store = deps.store();
      const api = deps.api(env.anthropicKey);
      const cfg = await loadConfig(store);
      const result = await runSetup(cfg, {
        createEnvironment: (p, o) => api.createEnvironment(p, o),
        updateEnvironment: (id, p, o) => api.updateEnvironment(id, p, o),
        createAgent: (p, o) => api.createAgent(p, o),
        updateAgent: (id, p, o) => api.updateAgent(id, p, o),
        save: (c) => saveConfig(store, c),
        hasTime: () => now() - started < SETUP_START_BUDGET_MS,
        callTimeoutMs: () => Math.max(1_000, Math.min(SETUP_MAX_CALL_MS, SETUP_DEADLINE_MS - (now() - started))),
      });
      return json(result);
    }

    if (parts[0] === "conversations" && parts.length === 1) {
      const store = deps.store();
      if (req.method === "GET") return json({ conversations: await listConversations(store) });
      requireMethod(req, "POST");
      return await createConversation(await readBody(req), env, store, deps.api(env.anthropicKey));
    }

    if (parts[0] === "conversations" && parts.length === 3 && ID_RE.test(parts[1])) {
      const id = parts[1];
      const store = deps.store();
      const conv = (await listConversations(store)).find((c) => c.id === id);
      if (!conv) return error(404, "That conversation was not found.");
      const api = deps.api(env.anthropicKey);
      switch (parts[2]) {
        case "messages": {
          requireMethod(req, "POST");
          const body = await readBody(req);
          const text = typeof body.text === "string" ? body.text.trim() : "";
          if (text.length < 1 || text.length > 8000) return error(400, "Please write a message between 1 and 8,000 characters.");
          await sendOrConflict(api, id, [{ type: "user.message", content: [{ type: "text", text }] }],
            "The agent can't take a new message right now: it is waiting for your approval or has reached its budget.");
          await maybeRetitle(store, conv, text).catch(() => undefined);
          return json({ ok: true }, 202);
        }
        case "events": {
          requireMethod(req, "GET");
          return json(await conversationEvents(api, env, conv, new URL(req.url).searchParams.get("after"), deps.fetch, hasTime));
        }
        case "confirm": {
          requireMethod(req, "POST");
          const body = await readBody(req);
          if (typeof body.toolUseId !== "string" || !ID_RE.test(body.toolUseId) || typeof body.allow !== "boolean") {
            return error(400, "The approval could not be read. Please try again.");
          }
          await sendOrConflict(api, id, [{ type: "user.tool_confirmation", tool_use_id: body.toolUseId, result: body.allow ? "allow" : "deny" }],
            "That request was already answered or is no longer waiting.");
          return json({ ok: true }, 202);
        }
        case "stop": {
          requireMethod(req, "POST");
          await sendOrConflict(api, id, [{ type: "user.interrupt" }], "The conversation could not be stopped right now.");
          return json({ ok: true }, 202);
        }
      }
    }
    return error(404, "Unknown Team page address.");
  } catch (err) {
    return toResponse(err);
  }
}

async function sendOrConflict(api: TeamApi, id: string, events: Parameters<TeamApi["sendEvents"]>[1], conflictMessage: string) {
  try {
    await api.sendEvents(id, events);
  } catch (err) {
    if ((err as { status?: unknown })?.status === 400) throw new HttpError(409, conflictMessage);
    throw err;
  }
}

function defaultTitle(agentKey: string): string {
  return `Chat with ${personaForKey(agentKey)}`;
}

async function createConversation(body: Record<string, unknown>, env: TeamEnv, store: BlobStore, api: TeamApi): Promise<Response> {
  const agentKey = typeof body.agentKey === "string" ? body.agentKey : "";
  if (!TEAM.some((m) => m.key === agentKey)) return error(400, "Please pick one of the team's agents.");
  const cfg = await loadConfig(store);
  const agent = cfg.agents[agentKey];
  if (!cfg.environmentId || !agent || !teamReady(cfg)) {
    return error(409, "The team is not set up yet (or needs an update). Use the Set up the team button first.");
  }
  const title = defaultTitle(agentKey);
  const session = await api.createSession({
    agent: { type: "agent", id: agent.id, version: agent.version },
    environment_id: cfg.environmentId,
    title,
    budget: { type: "limit", max_list_cost: { amount: String(Math.round(env.budgetUsd * 100)), currency: "USD" } },
    resources: [
      {
        type: "github_repository",
        url: `https://github.com/${env.repo}`,
        authorization_token: env.githubToken,
        mount_path: MOUNT_PATH,
        checkout: { type: "branch", name: "main" },
      },
    ],
    metadata: { app: "contract-lens-team", agentKey },
  });
  const entry: Conversation = { id: session.id, agentKey, title, createdAt: new Date().toISOString() };
  await updateConversations(store, (list) => [entry, ...list.filter((c) => c.id !== entry.id)]);
  return json({ id: session.id });
}

async function maybeRetitle(store: BlobStore, conv: Conversation, text: string) {
  if (conv.title !== defaultTitle(conv.agentKey)) return;
  const oneLine = text.replace(/\s+/g, " ").trim();
  const title = oneLine.length > 60 ? `${oneLine.slice(0, 59)}…` : oneLine;
  await updateConversations(store, (list) => {
    const c = list.find((x) => x.id === conv.id);
    if (!c || c.title !== defaultTitle(c.agentKey)) return null;
    c.title = title;
    return list;
  });
}

async function conversationEvents(
  api: TeamApi,
  env: TeamEnv,
  conv: Conversation,
  after: string | null,
  fetchImpl: FetchLike,
  hasTime: () => boolean,
) {
  // Primary list + thread list in parallel; then each child thread's own events (the primary list
  // only has a condensed view of subagents: no tool calls of theirs except approvals/custom tools).
  const [session, rawEvents, threadList] = await Promise.all([
    api.retrieveSession(conv.id),
    api.listEvents(conv.id, hasTime),
    api.listThreads(conv.id, hasTime).catch((): ThreadInfo[] => []),
  ]);
  const events = dedupeEvents(rawEvents);
  const primary = personaForKey(conv.agentKey);
  const extra: Record<string, string> = {};
  for (const t of threadList) if (t.agentName) extra[t.id] = t.agentName;
  const threads = threadNames(events, extra);

  const children = hasTime() ? childThreadsToRead(threadList, decodeCursor(after)) : [];
  const childWork = Promise.all(
    children.map((t) =>
      api
        .listThreadEvents(conv.id, t.id, hasTime)
        .then((evts) => ({ evts, list: mapThreadEvents(evts, threads[t.id] ?? personaForAgentName(t.agentName)) }))
        .catch(() => ({ evts: [] as SessionEvent[], list: [] as UiEvent[] })),
    ),
  );

  const pending = pendingCustomToolUses(events);
  const [echoed, childResults] = await Promise.all([
    pending.length
      ? answerCustomToolUses(pending, {
          repo: env.repo,
          token: env.githubToken,
          fetch: fetchImpl,
          send: (evts) => api.sendEvents(conv.id, evts),
          personaFor: (e) => (e.session_thread_id ? (threads[e.session_thread_id] ?? primary) : primary),
          hasTime,
        })
      : Promise.resolve([] as SessionEvent[]),
    childWork,
  ]);
  const all = [...events, ...echoed];
  const status = echoed.length && session.status === "idle" ? "working" : deriveStatus(session.status, all);

  const queued = new Set<string>();
  for (const e of all) if (!e.processed_at && e.id) queued.add(e.id);
  for (const r of childResults) for (const e of r.evts) if (!e.processed_at && e.id) queued.add(e.id);
  const timeline = mergeTimeline([mapEvents(all, { primary, threads }), ...childResults.map((r) => r.list)]);
  const page = pageAfter(timeline, after, queued);
  return {
    status,
    costUsd: costUsd(session.listCost, all),
    events: page.events,
    cursor: page.cursor,
  };
}

function toResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return error(err.status, err.message, {});
  }
  const status = (err as { status?: unknown })?.status;
  const name = (err as { constructor?: { name?: string } })?.constructor?.name ?? "Error";
  // Log only the error class and HTTP status - never request bodies, headers or secrets.
  console.error("team api error", { name, status: typeof status === "number" ? status : undefined });
  if (status === 404) return error(404, "That conversation no longer exists.");
  if (status === 401 || status === 403) return error(502, "The Anthropic API key was rejected. Ask the site owner to check ANTHROPIC_API_KEY.");
  if (status === 429) return error(503, "The AI service is busy right now. Please try again in a moment.");
  if (/Timeout/i.test(name)) return error(504, "The AI service took too long to answer. Please try again.");
  return error(502, "The AI service had a problem. Please try again.");
}
