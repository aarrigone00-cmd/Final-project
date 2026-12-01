// Team page: the only file that calls the Anthropic SDK at runtime. Adapts the SDK to the
// small TeamApi interface the handler uses (tests substitute a fake).
import Anthropic from "@anthropic-ai/sdk";
import type { AgentCreateParams } from "@anthropic-ai/sdk/resources/beta/agents/agents";
import type { EnvironmentCreateParams } from "@anthropic-ai/sdk/resources/beta/environments/environments";
import type { BetaManagedAgentsEventParams } from "@anthropic-ai/sdk/resources/beta/sessions/events";
import type { SessionCreateParams } from "@anthropic-ai/sdk/resources/beta/sessions/sessions";
import type { AgentRef } from "./team-agents.ts";
import type { SessionEvent } from "./team-events.ts";

export interface SessionInfo {
  status: string;
  listCost: { amount: string } | null;
}

export interface TeamApi {
  createEnvironment(params: EnvironmentCreateParams): Promise<{ id: string }>;
  updateEnvironment(id: string, params: EnvironmentCreateParams): Promise<unknown>;
  createAgent(params: AgentCreateParams): Promise<AgentRef>;
  updateAgent(id: string, params: AgentCreateParams): Promise<AgentRef>;
  createSession(params: SessionCreateParams): Promise<{ id: string }>;
  retrieveSession(id: string): Promise<SessionInfo>;
  /** Every event, oldest first, following `next_page` until done or out of time. */
  listEvents(id: string, hasTime: () => boolean): Promise<SessionEvent[]>;
  /** session_thread_id -> agent name, for attributing calls cross-posted from subagent threads. */
  listThreads(id: string): Promise<Record<string, string>>;
  sendEvents(id: string, events: BetaManagedAgentsEventParams[]): Promise<SessionEvent[]>;
}

export function anthropicTeamApi(apiKey: string): TeamApi {
  // Netlify functions stop at ~10s, so keep each call short and let the browser retry.
  const client = new Anthropic({ apiKey, timeout: 6_000, maxRetries: 0 });
  return {
    async createEnvironment(params) {
      const env = await client.beta.environments.create(params);
      return { id: env.id };
    },
    updateEnvironment(id, params) {
      return client.beta.environments.update(id, {
        name: params.name,
        description: params.description,
        config: params.config,
      });
    },
    async createAgent(params) {
      const a = await client.beta.agents.create(params);
      return { id: a.id, version: a.version };
    },
    async updateAgent(id, params) {
      // `version` is optional on update; omitted = unconditional, which fits a setup that owns the definitions.
      const a = await client.beta.agents.update(id, params);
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
    async listThreads(id) {
      const names: Record<string, string> = {};
      for await (const t of client.beta.sessions.threads.list(id)) {
        if ("name" in t.agent && typeof t.agent.name === "string") names[t.id] = t.agent.name;
      }
      return names;
    },
    async sendEvents(id, events) {
      const res = await client.beta.sessions.events.send(id, { events });
      return (res.data ?? []) as SessionEvent[];
    },
  };
}
