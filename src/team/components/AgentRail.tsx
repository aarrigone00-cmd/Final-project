import { agentVars, orderAgents, relativeDay } from "../agents";
import type { Conversation, TeamAgent } from "../types";
import { PlusIcon } from "./TeamIcons";

export function Avatar({ agent, size = "md" }: { agent: Pick<TeamAgent, "key" | "persona"> | undefined; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "size-6 text-[11px]" : "size-9 text-caption";
  return (
    <span
      aria-hidden="true"
      style={agentVars(agent?.key)}
      className={`${dim} grid shrink-0 place-items-center rounded-pill border-2 border-[var(--agent)] bg-[color-mix(in_srgb,var(--agent)_22%,transparent)] font-semibold text-ink`}
    >
      {agent?.persona.slice(0, 1) ?? "?"}
    </span>
  );
}

interface Props {
  agents: TeamAgent[];
  conversations: Conversation[];
  conversationsError: string | null;
  activeAgentKey: string;
  activeConversationId: string | null;
  onPickAgent: (key: string) => void;
  onOpenConversation: (c: Conversation) => void;
}

export function AgentRail({
  agents,
  conversations,
  conversationsError,
  activeAgentKey,
  activeConversationId,
  onPickAgent,
  onOpenConversation,
}: Props) {
  const { lead, specialists } = orderAgents(agents);
  const isNewDraft = activeConversationId === null;
  const agentName = (key: string) => agents.find((a) => a.key === key)?.persona ?? key;

  return (
    <nav aria-label="Team and conversations" className="flex flex-col gap-5">
      <section aria-labelledby="rail-team">
        <h2 id="rail-team" className="px-2 text-caption font-semibold uppercase tracking-wide text-ink-2">
          Start a conversation
        </h2>
        <ul className="mt-2 space-y-1">
          {lead && (
            <li>
              <button
                type="button"
                onClick={() => onPickAgent(lead.key)}
                aria-current={isNewDraft && activeAgentKey === lead.key ? "true" : undefined}
                style={agentVars(lead.key)}
                className="lift flex w-full items-center gap-3 rounded-sm border border-[color-mix(in_srgb,var(--agent)_45%,transparent)] bg-accent-soft p-3 text-left hover:bg-[color-mix(in_srgb,var(--agent)_18%,transparent)] aria-[current=true]:ring-2 aria-[current=true]:ring-ring"
              >
                <Avatar agent={lead} />
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{lead.persona}</span>
                  <span className="block text-caption text-ink-2">Team lead — brings in the others</span>
                </span>
                <PlusIcon className="ml-auto size-4 shrink-0 text-ink-2" />
              </button>
            </li>
          )}
        </ul>
        <h3 className="mt-4 px-2 text-caption font-medium text-ink-2">Or ask a specialist directly</h3>
        <ul className="mt-1.5 space-y-0.5">
          {specialists.map((a) => (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => onPickAgent(a.key)}
                aria-current={isNewDraft && activeAgentKey === a.key ? "true" : undefined}
                title={a.description}
                className="press flex min-h-11 w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left hover:bg-row-hover aria-[current=true]:bg-accent-soft"
              >
                <Avatar agent={a} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-body font-medium text-ink">{a.persona}</span>
                  <span className="block truncate text-caption text-ink-2">{a.role}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rail-recent">
        <h2 id="rail-recent" className="px-2 text-caption font-semibold uppercase tracking-wide text-ink-2">
          Recent conversations
        </h2>
        {conversationsError ? (
          <p className="mt-2 px-2 text-caption text-danger">{conversationsError}</p>
        ) : conversations.length === 0 ? (
          <p className="mt-2 px-2 text-caption text-ink-2">None yet. Your conversations will appear here.</p>
        ) : (
          <ul className="mt-2 space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onOpenConversation(c)}
                  aria-current={c.id === activeConversationId ? "page" : undefined}
                  className="press flex min-h-11 w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left hover:bg-row-hover aria-[current=page]:bg-accent-soft"
                >
                  <Avatar agent={{ key: c.agentKey, persona: agentName(c.agentKey) }} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body text-ink">{c.title || "Untitled conversation"}</span>
                    <span className="block truncate text-caption text-ink-2">
                      {agentName(c.agentKey)} · {relativeDay(c.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </nav>
  );
}
