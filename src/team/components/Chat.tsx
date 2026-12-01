import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AlertIcon, Spinner } from "../../components/Icons";
import { byPersona, LEAD_KEY } from "../agents";
import type { SessionStatus, TeamAgent, UiEvent } from "../types";
import { Avatar } from "./AgentRail";
import { ActivityGroup, AgentBubble, ApprovalCard, DelegationLine, groupRows, PullRequestCard, StatusLine, UserBubble } from "./Events";
import { StatusBar } from "./StatusBar";
import { SendIcon } from "./TeamIcons";

const MAX_LEN = 8000;

/** Markdown → plain text for screen-reader announcements. */
const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, " (code) ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const LEAD_PROMPTS = [
  "Introduce the team",
  "Ask Grant to explain obligations vs outlays",
  "Hide the agency column when I search by agency",
];
const specialistPrompts = (a: TeamAgent) => [
  `What do you do on this team, ${a.persona}?`,
  "What would you improve in Contract Lens first?",
  "What do you need from me to get started?",
];

export interface ChatHandle {
  focusComposer: () => void;
}

interface Props {
  agent: TeamAgent | undefined;
  agents: TeamAgent[];
  events: UiEvent[];
  freshIds: Set<string>;
  pending: string[];
  status: SessionStatus | null;
  costUsd: number | null;
  loading: boolean;
  error: string | null;
  sendError: string | null;
  sending: boolean;
  onSend: (text: string) => Promise<boolean>;
  onDecide: (toolUseId: string, allow: boolean) => Promise<void>;
  onStop: () => Promise<void>;
  onRetry: () => void;
}

export const Chat = forwardRef<ChatHandle, Props>(function Chat(props, ref) {
  const { agent, agents, events, freshIds, pending, status, costUsd, loading, error, sendError, sending } = props;
  const [draft, setDraft] = useState("");
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  useImperativeHandle(ref, () => ({ focusComposer: () => inputRef.current?.focus() }), []);

  const rows = useMemo(() => groupRows(events), [events]);
  const isEmpty = !loading && events.length === 0 && pending.length === 0;
  const isLead = agent?.key === LEAD_KEY;
  const prompts = agent && !isLead ? specialistPrompts(agent) : LEAD_PROMPTS;
  const blocked = status === "budget_reached" || status === "ended";

  // Announce new agent messages / approvals / PRs to screen readers (not the history on first load).
  useEffect(() => {
    if (!freshIds.size) return;
    const parts: string[] = [];
    for (const e of events) {
      if (!freshIds.has(e.id)) continue;
      if (e.kind === "agent") parts.push(`${e.agent} says: ${plain(e.text).slice(0, 200)}`);
      else if (e.kind === "approval") parts.push(`${e.agent} needs your approval.`);
      else if (e.kind === "pull_request") parts.push(`${e.agent} opened a pull request: ${e.title}`);
    }
    if (parts.length) setAnnounce(parts.join(" "));
  }, [freshIds, events]);

  // Keep the newest message in view unless the user scrolled up to read.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [rows.length, pending.length, events]);

  // Resize the composer to its content (up to ~8 lines).
  useLayoutEffect(() => {
    const t = inputRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${Math.min(t.scrollHeight, 200)}px`;
  }, [draft]);

  async function submit(text = draft) {
    const t = text.trim();
    if (!t || sending || blocked || t.length > MAX_LEN) return;
    nearBottom.current = true;
    const ok = await props.onSend(t);
    if (ok && text === draft) setDraft("");
    inputRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  }

  const name = agent?.persona ?? "the team";
  const over = draft.length > MAX_LEN;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6"
        tabIndex={-1}
      >
        {loading && events.length === 0 && pending.length === 0 ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading conversation">
            {[70, 45, 60].map((w, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="skeleton size-9 rounded-pill" />
                <div className="skeleton h-16" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        ) : isEmpty ? (
          <EmptyState agent={agent} prompts={prompts} disabled={sending} onPick={(p) => void submit(p)} />
        ) : (
          <ol className="mx-auto flex max-w-3xl flex-col gap-4" aria-label={`Conversation with ${name}`}>
            {rows.map((r) => (
              <li key={r.type === "activity" ? `g-${r.id}` : r.event.id} className="animate-fade-in">
                {r.type === "activity" ? <ActivityGroup events={r.events} /> : renderEvent(r.event)}
              </li>
            ))}
            {pending.map((p, i) => (
              <li key={`pending-${i}`}>
                <UserBubble text={p} pending />
              </li>
            ))}
          </ol>
        )}
        {error && (
          <p role="alert" className="mx-auto mt-4 flex max-w-3xl items-center gap-2 rounded-sm bg-danger-soft px-3 py-2 text-caption text-ink">
            <AlertIcon className="size-4 shrink-0 text-danger" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={props.onRetry} className="min-h-11 rounded-sm px-2 font-medium text-accent-text hover:bg-row-hover sm:min-h-9">
              Try again
            </button>
          </p>
        )}
      </div>

      <div className="border-t border-divider px-3 pb-3 pt-2 sm:px-6 sm:pb-4">
        <div className="mx-auto max-w-3xl">
          <StatusBar status={status} costUsd={costUsd} onStop={props.onStop} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="glass mt-1 flex items-end gap-2 rounded-md p-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
          >
            <label htmlFor="team-composer" className="sr-only">
              Message {name}
            </label>
            <textarea
              ref={inputRef}
              id="team-composer"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={blocked}
              aria-describedby="composer-hint"
              aria-invalid={over || undefined}
              placeholder={blocked ? "Start a new conversation to continue" : `Message ${name}…`}
              className="max-h-[200px] min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-body text-ink outline-none placeholder:text-ink-2 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending || blocked || over}
              aria-label={sending ? "Sending" : "Send message"}
              className="press grid size-11 shrink-0 place-items-center rounded-sm bg-accent text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {sending ? <Spinner className="size-4" /> : <SendIcon className="size-5" />}
            </button>
          </form>
          <p id="composer-hint" className="mt-1.5 flex flex-wrap justify-between gap-x-3 px-1 text-caption text-ink-2">
            <span className="max-sm:hidden">Enter to send · Shift+Enter for a new line</span>
            {sendError ? (
              <span role="alert" className="text-danger">
                {sendError}
              </span>
            ) : over ? (
              <span className="text-danger num">
                {draft.length.toLocaleString()} / {MAX_LEN.toLocaleString()} characters — please shorten
              </span>
            ) : (
              <span>Changes arrive as pull requests. Nothing goes live without you.</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );

  function renderEvent(e: UiEvent) {
    switch (e.kind) {
      case "user":
        return <UserBubble text={e.text} />;
      case "agent":
        return <AgentBubble e={e} agent={byPersona(agents, e.agent)} />;
      case "delegation":
        return <DelegationLine e={e} agents={agents} />;
      case "activity":
        return <ActivityGroup events={[e]} />;
      case "approval":
        return <ApprovalCard e={e} agent={byPersona(agents, e.agent)} onDecide={props.onDecide} />;
      case "pull_request":
        return <PullRequestCard e={e} agent={byPersona(agents, e.agent)} />;
      case "status":
        return <StatusLine e={e} />;
    }
  }
});

function EmptyState({
  agent,
  prompts,
  disabled,
  onPick,
}: {
  agent: TeamAgent | undefined;
  prompts: string[];
  disabled: boolean;
  onPick: (p: string) => void;
}) {
  const isLead = agent?.key === LEAD_KEY;
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center sm:py-16">
      {agent && (
        <span className="mb-4 scale-125">
          <Avatar agent={agent} />
        </span>
      )}
      <h2 className="text-title font-semibold text-ink">Say hi to {agent?.persona ?? "Atlas"}</h2>
      <p className="mt-1.5 line-clamp-3 text-body text-ink-2">
        {isLead || !agent
          ? "Atlas leads the team. Ask a question or describe a change to Contract Lens, and Atlas brings in the right specialists."
          : `${agent.role}. ${agent.description}`}
      </p>
      <ul className="mt-6 flex w-full flex-col gap-2" aria-label="Example messages">
        {prompts.map((p) => (
          <li key={p}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(p)}
              className="lift glass flex min-h-11 w-full items-center justify-between gap-3 rounded-sm px-4 py-2.5 text-left text-body text-ink hover:bg-surface-strong disabled:opacity-60"
            >
              {p}
              <SendIcon className="size-4 shrink-0 text-ink-2" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
