// Team page persistence in Netlify Blobs store `team` (strong consistency):
//   team-config   -> TeamConfig (environment + agent IDs/versions)
//   conversations -> Conversation[] newest first, max 50
import { getStore } from "@netlify/blobs";
import { normalizeConfig, type TeamConfig } from "./team-agents.ts";

export interface Conversation {
  id: string;
  agentKey: string;
  title: string;
  createdAt: string;
}

const MAX_CONVERSATIONS = 50;

/** The subset of the Blobs Store API used here (lets tests pass an in-memory fake). */
export interface BlobStore {
  get(key: string, options: { type: "json"; consistency?: "strong" | "eventual" }): Promise<unknown>;
  getWithMetadata(
    key: string,
    options: { type: "json"; consistency?: "strong" | "eventual" },
  ): Promise<{ data: unknown; etag?: string } | null>;
  setJSON(key: string, data: unknown, options?: { onlyIfMatch?: string; onlyIfNew?: boolean }): Promise<{ modified: boolean }>;
}

export function teamStore(): BlobStore {
  return getStore("team", { consistency: "strong" }) as unknown as BlobStore;
}

export async function loadConfig(store: BlobStore): Promise<TeamConfig> {
  return normalizeConfig(await store.get("team-config", { type: "json", consistency: "strong" }));
}

export async function saveConfig(store: BlobStore, cfg: TeamConfig): Promise<void> {
  await store.setJSON("team-config", cfg);
}

function normalizeList(raw: unknown): Conversation[] {
  return Array.isArray(raw)
    ? raw.filter((c): c is Conversation => !!c && typeof c.id === "string" && typeof c.agentKey === "string")
    : [];
}

export async function listConversations(store: BlobStore): Promise<Conversation[]> {
  return normalizeList(await store.get("conversations", { type: "json", consistency: "strong" }));
}

/** Read-modify-write with an ETag check so two tabs can't overwrite each other's changes. */
export async function updateConversations(
  store: BlobStore,
  change: (list: Conversation[]) => Conversation[] | null,
): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await store.getWithMetadata("conversations", { type: "json", consistency: "strong" });
    const next = change(normalizeList(current?.data));
    if (!next) return;
    const trimmed = next.slice(0, MAX_CONVERSATIONS);
    const res = current?.etag
      ? await store.setJSON("conversations", trimmed, { onlyIfMatch: current.etag })
      : await store.setJSON("conversations", trimmed, { onlyIfNew: true });
    if (res.modified) return;
  }
  throw new Error("Could not save the conversation list (too many simultaneous changes).");
}
