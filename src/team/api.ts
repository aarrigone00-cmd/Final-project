/** Typed client for /api/team/* (contract: docs/decisions/003-team-page.md). Cookie auth, same origin only. */
import type { Conversation, EventsResponse, SetupResult, TeamStatus } from "./types";

const BASE = "/api/team";

export class TeamApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const FALLBACK: Record<number, string> = {
  401: "Please sign in again.",
  404: "That conversation wasn't found.",
  429: "Too many requests. Wait a moment and try again.",
  503: "The team isn't configured on the server yet.",
};

async function call<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, {
      credentials: "same-origin",
      ...init,
      signal,
      headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new TeamApiError(0, "Can't reach the server. Check your connection and try again.", null);
  }
  if (res.status === 204 || res.status === 202) {
    // 202 may or may not carry a body; we never need it.
    return undefined as T;
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const msg =
      (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
        ? (body as { error: string }).error
        : null) ??
      (body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : null) ??
      FALLBACK[res.status] ??
      "Something went wrong. Please try again.";
    throw new TeamApiError(res.status, msg, body);
  }
  return body as T;
}

const json = (method: string, data?: unknown): RequestInit => ({
  method,
  body: data === undefined ? undefined : JSON.stringify(data),
});

export const teamApi = {
  login: (password: string) => call<void>("login", json("POST", { password })),
  logout: () => call<void>("logout", { method: "POST" }),
  status: (signal?: AbortSignal) => call<TeamStatus>("status", {}, signal),
  setup: () => call<SetupResult>("setup", { method: "POST" }),
  conversations: (signal?: AbortSignal) => call<{ conversations: Conversation[] }>("conversations", {}, signal),
  createConversation: (agentKey: string) => call<{ id: string }>("conversations", json("POST", { agentKey })),
  send: (id: string, text: string) =>
    call<void>(`conversations/${encodeURIComponent(id)}/messages`, json("POST", { text })),
  events: (id: string, after: string | null, signal?: AbortSignal) =>
    call<EventsResponse>(
      `conversations/${encodeURIComponent(id)}/events${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      {},
      signal,
    ),
  confirm: (id: string, toolUseId: string, allow: boolean) =>
    call<void>(`conversations/${encodeURIComponent(id)}/confirm`, json("POST", { toolUseId, allow })),
  stop: (id: string) => call<void>(`conversations/${encodeURIComponent(id)}/stop`, { method: "POST" }),
};

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
