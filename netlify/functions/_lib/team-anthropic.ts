// Team page: the only file that calls the Anthropic SDK at runtime. Adapts the SDK to the
// small TeamApi interface the handler uses (tests substitute a fake).
import Anthropic from "@anthropic-ai/sdk";
import type { AgentCreateParams } from "@anthropic-ai/sdk/resources/beta/agents/agents";
import type { EnvironmentCreateParams } from "@anthropic-ai/sdk/resources/beta/environments/environments";
import type { BetaManagedAgentsEventParams } from "@anthropic-ai/sdk/resources/beta/sessions/events";
import type { SessionCreateParams } from "@anthropic-ai/sdk/resources/beta/sessions/sessions";
import type { AgentRef } from "./team-agents.ts";
import type { SessionEvent, ThreadInfo } from "./team-events.ts";

export interface SessionInfo {
  status: string;
  listCost: { amount: string } | null;
}

/** Per-call options for setup writes: `timeoutMs` overrides the client's default timeout. */
export interface CallOptions {
  timeoutMs?: number;
}

export interface TeamApi {
  createEnvironment(params: EnvironmentCreateParams, opts?: CallOptions): Promise<{ id: string }>;
  updateEnvironment(id: string, params: EnvironmentCreateParams, opts?: CallOptions): Promise<unknown>;
  createAgent(params: AgentCreateParams, opts?: CallOptions): Promise<AgentRef>;
  updateAgent(id: string, params: AgentCreateParams, opts?: CallOptions): Promise<AgentRef>;
  createSession(params: SessionCreateParams): Promise<{ id: string }>;
  retrieveSession(id: string): Promise<SessionInfo>;
  /** Every event, oldest first, following `next_page` until done or out of time. */
  listEvents(id: string, hasTime: () => boolean): Promise<SessionEvent[]>;
  /** The session's threads (primary included), paging until done or out of time. */
  listThreads(id: string, hasTime: () => boolean): Promise<ThreadInfo[]>;
  /** One thread's events, oldest first, paging until done or out of time. */
  listThreadEvents(sessionId: string, threadId: string, hasTime: () => boolean): Promise<SessionEvent[]>;
  sendEvents(id: string, events: BetaManagedAgentsEventParams[]): Promise<SessionEvent[]>;
}

export function anthropicTeamApi(apiKey: string): TeamApi {
  // Netlify functions stop at ~10s, so keep each call short and let the browser retry.
  const client = new Anthropic({ apiKey, timeout: 6_000, maxRetries: 0 });
  const req = (opts?: CallOptions) => (opts?.timeoutMs ? { timeout: opts.timeoutMs } : undefined);
  return {
    async createEnvironment(params, opts) {
      const env = await client.beta.environments.create(params, req(opts));
      return { id: env.id };
    },
    updateEnvironment(id, params, opts) {
      return client.beta.environments.update(
        id,
        { name: params.name, description: params.description, config: params.config },
        req(opts),
      );
    },
    async createAgent(params, opts) {
      const a = await client.beta.agents.create(params, req(opts));
      return { id: a.id, version: a.version };
    },
    async updateAgent(id, params, opts) {
      // `version` is optional on update; omitted = unconditional, which fits a setup that owns the definitions.
      const a = await client.beta.agents.update(id, params, req(opts));
      return { id: a.id, version: a.version };
    },
    async createSession(params) {
      const s = await client.beta.sessions.create(params);
      return { id: s.id };
    },
    async retrieveSession(id) {
      const s = await client.beta.sessions.retrieve(id);
      return { status: s.status, listCost: s.usage?.list_cost ?? null };
    },
    async listEvents(id, hasTime) {
      let page = await client.beta.sessions.events.list(id, { limit: 1000, order: "asc" });
      const all: SessionEvent[] = [...page.data];
      while (page.hasNextPage() && hasTime()) {
        page = await page.getNextPage();
        all.push(...page.data);
      }
      return all;
    },
    async listThreads(id, hasTime) {
      const out: ThreadInfo[] = [];
      for await (const t of client.beta.sessions.threads.list(id, { limit: 100 })) {
        out.push({
          id: t.id,
          agentName: "name" in t.agent && typeof t.agent.name === "string" ? t.agent.name : null,
          advisor: t.agent.type === "advisor",
          parentThreadId: t.parent_thread_id,
          status: t.status,
          archived: !!t.archived_at,
          updatedAt: t.updated_at,
        });
        if (!hasTime()) break;
      }
      return out;
    },
    async listThreadEvents(sessionId, threadId, hasTime) {
      let page = await client.beta.sessions.threads.events.list(threadId, { session_id: sessionId, limit: 1000 });
      const all: SessionEvent[] = [...page.data];
      while (page.hasNextPage() && hasTime()) {
        page = await page.getNextPage();
        all.push(...page.data);
      }
      return all;
    },
    async sendEvents(id, events) {
      const res = await client.beta.sessions.events.send(id, { events });
      return (res.data ?? []) as SessionEvent[];
    },
  };
}
