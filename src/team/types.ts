/** Shapes from docs/decisions/003-team-page.md — the only contract the browser sees. */

export type UiEvent =
  | { id: string; at: string; kind: "user"; text: string }
  | { id: string; at: string; kind: "agent"; agent: string; text: string }
  | { id: string; at: string; kind: "delegation"; from: string; to: string; text: string }
  | { id: string; at: string; kind: "activity"; agent: string; text: string }
  | { id: string; at: string; kind: "approval"; agent: string; toolUseId: string; text: string; resolved: boolean }
  | { id: string; at: string; kind: "pull_request"; agent: string; url: string; title: string }
  | { id: string; at: string; kind: "status"; text: string };

export type UiEventKind = UiEvent["kind"];

export type SessionStatus = "working" | "waiting" | "needs_approval" | "budget_reached" | "ended" | "error";

export interface TeamAgent {
  key: string;
  persona: string;
  role: string;
  description: string;
}

export interface TeamStatus {
  configured: { anthropic: boolean; github: boolean; password: boolean };
  ready: boolean;
  agents: TeamAgent[];
}

export interface SetupResult {
  ready: boolean;
  /** Always the whole team; each entry says whether that agent is set up yet. */
  agents: { key: string; ready?: boolean }[];
  /** Plain-language reason, present when a round hit a problem and the team isn't ready. */
  error?: string;
}

export interface Conversation {
  id: string;
  agentKey: string;
  title: string;
  createdAt: string;
}

export interface EventsResponse {
  status: SessionStatus;
  costUsd?: number | null;
  events: UiEvent[];
  /** Opaque; send back as `?after=` on the next poll (003 "Events cursor"). Older servers omit it. */
  cursor?: string | null;
}

/** Environment variable each `configured` flag stands for (003 "Secrets"). */
export const ENV_NAMES: Record<keyof TeamStatus["configured"], string> = {
  anthropic: "ANTHROPIC_API_KEY",
  github: "GITHUB_TOKEN",
  password: "TEAM_PASSWORD",
};
