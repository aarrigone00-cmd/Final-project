// Team page: Managed Agents configuration and the idempotent, resumable setup
// (docs/decisions/003-team-page.md "Agents" and "Setup"). No SDK runtime import here -
// the router injects the client calls, so this file is testable with fakes.
import { createHash } from "node:crypto";
import type { AgentCreateParams } from "@anthropic-ai/sdk/resources/beta/agents/agents";
import type { EnvironmentCreateParams } from "@anthropic-ai/sdk/resources/beta/environments/environments";
import { TEAM, type TeamMember } from "./team.generated.ts";

export const MODEL = "claude-opus-5-5";
export const COORDINATOR_KEY = "orchestrator";
export const MOUNT_PATH = "/workspace/Final-project";
export const ALLOWED_HOSTS = [
  "api.usaspending.gov",
  "www.usaspending.gov",
  "docs.netlify.com",
  "21st.dev",
  "reactbits.dev",
  "github.com",
  "raw.githubusercontent.com",
];
export const OPEN_PR_TOOL_NAME = "open_pull_request";

export function hostedSuffix(key: string): string {
  return `

---
## Hosted environment
- You run in a hosted sandbox. The repository is at \`${MOUNT_PATH}\` (checked out from \`main\`). The project skills from \`.claude/skills/\` are available. Read your knowledge folder \`agents/${key}/knowledge/\` before each task.
- Making changes: create a branch named \`team/<short-description>\`, commit with a clear message, run \`npm ci && npm run build\` and fix errors, \`git push -u origin <branch>\`, then call the \`open_pull_request\` tool. **Never push to \`main\`.** Only the agent that made the commits opens the PR (Atlas, when coordinating).
- Explain in plain language; the user is a federal contracts expert, not a developer.`;
}

const COORDINATOR_SUFFIX = `
- Delegate each specialist task with a self-contained brief including file paths; subagents share the filesystem but not your conversation. You open the pull request once the work is verified.
- Your team members appear in \`list_agents\` as "<Persona> (<key>)", for example "Nova (netlify-expert)".`;

export const OPEN_PR_TOOL = {
  type: "custom" as const,
  name: OPEN_PR_TOOL_NAME,
  description:
    "Open a GitHub pull request from a branch you already pushed to the repository. Use after pushing your commits. Never use main as the branch.",
  input_schema: {
    type: "object" as const,
    additionalProperties: false,
    required: ["branch", "title", "body"],
    properties: {
      branch: { type: "string" },
      title: { type: "string" },
      body: { type: "string", description: "Plain-language summary of what changed and how to check it" },
    },
  },
};

export function agentName(m: TeamMember): string {
  return `${m.persona} (${m.key})`;
}

export function environmentParams(): EnvironmentCreateParams {
  return {
    name: "contract-lens-team",
    description: "Contract Lens team page sandboxes",
    config: {
      type: "cloud",
      networking: {
        type: "limited",
        allow_package_managers: true,
        allow_mcp_servers: false,
        allowed_hosts: [...ALLOWED_HOSTS],
      },
    },
  };
}

export interface AgentRef {
  id: string;
  version: number;
}

/** Full agent definition. `roster` is required for the coordinator (the 9 specialists). */
export function agentParams(m: TeamMember, roster: AgentRef[] = []): AgentCreateParams {
  const isCoordinator = m.key === COORDINATOR_KEY;
  const params: AgentCreateParams = {
    name: agentName(m),
    description: m.description.slice(0, 2048),
    model: MODEL,
    system: m.system + hostedSuffix(m.key) + (isCoordinator ? COORDINATOR_SUFFIX : ""),
    metadata: { app: "contract-lens-team", key: m.key },
    tools: [
      {
        type: "agent_toolset_20260401",
        default_config: { enabled: true, permission_policy: { type: "auto" } },
        configs: [
          { name: "web_search", enabled: true, allowed_domains: [...ALLOWED_HOSTS] },
          { name: "web_fetch", enabled: true, allowed_domains: [...ALLOWED_HOSTS] },
        ],
      },
      OPEN_PR_TOOL,
    ],
  };
  if (isCoordinator) {
    params.multiagent = {
      type: "multiagent_20261001",
      subagents: {
        type: "enabled",
        predefined_agents: roster.map((r) => ({ type: "agent" as const, id: r.id, version: r.version })),
        inline_agents: { type: "disabled" },
      },
      workflows: { type: "disabled" },
    };
  }
  return params;
}

export function configHash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);
}

// ---------------------------------------------------------------- stored config

export interface StoredAgent extends AgentRef {
  hash: string;
}

/** Blobs `team` / `team-config`. `hash` fields record which definition each resource was last synced to. */
export interface TeamConfig {
  environmentId?: string;
  environmentHash?: string;
  agents: Record<string, StoredAgent>;
}

export function emptyConfig(): TeamConfig {
  return { agents: {} };
}

export function normalizeConfig(raw: unknown): TeamConfig {
  if (!raw || typeof raw !== "object") return emptyConfig();
  const r = raw as Partial<TeamConfig>;
  return {
    environmentId: typeof r.environmentId === "string" ? r.environmentId : undefined,
    environmentHash: typeof r.environmentHash === "string" ? r.environmentHash : undefined,
    agents: r.agents && typeof r.agents === "object" ? { ...r.agents } : {},
  };
}

export function specialists(): TeamMember[] {
  return TEAM.filter((m) => m.key !== COORDINATOR_KEY);
}

export function coordinator(): TeamMember {
  const c = TEAM.find((m) => m.key === COORDINATOR_KEY);
  if (!c) throw new Error("Team definition has no orchestrator");
  return c;
}

function roster(cfg: TeamConfig): AgentRef[] | null {
  const refs: AgentRef[] = [];
  for (const m of specialists()) {
    const a = cfg.agents[m.key];
    if (!a) return null;
    refs.push({ id: a.id, version: a.version });
  }
  return refs;
}

/** The definition hash this member should have right now, or null if its roster isn't ready. */
export function desiredHash(m: TeamMember, cfg: TeamConfig): string | null {
  if (m.key !== COORDINATOR_KEY) return configHash(agentParams(m));
  const r = roster(cfg);
  return r ? configHash(agentParams(m, r)) : null;
}

export function memberReady(m: TeamMember, cfg: TeamConfig): boolean {
  const a = cfg.agents[m.key];
  const want = desiredHash(m, cfg);
  return !!a && want !== null && a.hash === want;
}

export function teamReady(cfg: TeamConfig): boolean {
  return (
    !!cfg.environmentId &&
    cfg.environmentHash === configHash(environmentParams()) &&
    specialists().every((m) => memberReady(m, cfg)) &&
    memberReady(coordinator(), cfg)
  );
}

export function publicAgents(cfg?: TeamConfig) {
  return TEAM.map((m) => ({
    key: m.key,
    persona: m.persona,
    role: m.role,
    description: m.description,
    ...(cfg ? { ready: memberReady(m, cfg) } : {}),
  }));
}

// ---------------------------------------------------------------- setup

export interface SetupCallOptions {
  /** Abort the call after this many ms, so it can't outlive the function's time limit. */
  timeoutMs?: number;
}

export interface SetupDeps {
  createEnvironment(params: EnvironmentCreateParams, opts?: SetupCallOptions): Promise<{ id: string }>;
  updateEnvironment(id: string, params: EnvironmentCreateParams, opts?: SetupCallOptions): Promise<unknown>;
  createAgent(params: AgentCreateParams, opts?: SetupCallOptions): Promise<AgentRef>;
  /** Unconditional update (no `version`): this setup owns the agents' definitions. */
  updateAgent(id: string, params: AgentCreateParams, opts?: SetupCallOptions): Promise<AgentRef>;
  save(cfg: TeamConfig): Promise<void>;
  /** True while there is time to start another API call. */
  hasTime(): boolean;
  /** Timeout for a call starting now, so it ends before the hard deadline. */
  callTimeoutMs?(): number;
}

export interface SetupResult {
  ready: boolean;
  agents: ReturnType<typeof publicAgents>;
  error?: string;
}

/**
 * Creates what's missing and updates what changed: environment, then the specialists in
 * parallel, then Atlas (whose roster pins the specialists' versions). Saves after every
 * step, so a call cut short by the time limit resumes on the next click.
 */
export async function runSetup(cfg: TeamConfig, deps: SetupDeps): Promise<SetupResult> {
  let saving: Promise<void> = Promise.resolve();
  const save = () => (saving = saving.then(() => deps.save(cfg)));
  const errors: string[] = [];
  const opts = (): SetupCallOptions | undefined => {
    const ms = deps.callTimeoutMs?.();
    return ms ? { timeoutMs: ms } : undefined;
  };

  const syncAgent = async (m: TeamMember, params: AgentCreateParams) => {
    const hash = configHash(params);
    const existing = cfg.agents[m.key];
    if (existing && existing.hash === hash) return;
    if (!deps.hasTime()) return;
    const ref = existing ? await deps.updateAgent(existing.id, params, opts()) : await deps.createAgent(params, opts());
    cfg.agents[m.key] = { id: ref.id, version: ref.version, hash };
    await save();
  };

  try {
    const env = environmentParams();
    const envHash = configHash(env);
    if (!cfg.environmentId) {
      if (deps.hasTime()) {
        const created = await deps.createEnvironment(env, opts());
        cfg.environmentId = created.id;
        cfg.environmentHash = envHash;
        await save();
      }
    } else if (cfg.environmentHash !== envHash && deps.hasTime()) {
      await deps.updateEnvironment(cfg.environmentId, env, opts());
      cfg.environmentHash = envHash;
      await save();
    }

    const results = await Promise.allSettled(specialists().map((m) => syncAgent(m, agentParams(m))));
    for (const r of results) if (r.status === "rejected") errors.push(describe(r.reason));

    const r = roster(cfg);
    if (r && specialists().every((m) => memberReady(m, cfg))) {
      const atlas = coordinator();
      await syncAgent(atlas, agentParams(atlas, r));
    }
  } catch (err) {
    errors.push(describe(err));
  }
  await saving.catch((err) => errors.push(describe(err)));

  const ready = teamReady(cfg);
  return {
    ready,
    agents: publicAgents(cfg),
    ...(errors.length && !ready ? { error: `Setup did not finish: ${errors[0]} Click the button again to retry.` } : {}),
  };
}

function describe(err: unknown): string {
  const status = (err as { status?: unknown })?.status;
  if (status === 401 || status === 403) return "the Anthropic API key was rejected or lacks Managed Agents access.";
  if (status === 429) return "the Anthropic API is rate limiting requests right now.";
  if (typeof status === "number") return `the Anthropic API returned an error (${status}).`;
  return "a request to the Anthropic API failed or timed out.";
}
