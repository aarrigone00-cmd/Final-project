import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ExternalIcon, Spinner } from "../../components/Icons";
import { agentVars, byPersona, timeLabel } from "../agents";
import { Markdown, safeHref } from "../markdown";
import type { TeamAgent, UiEvent } from "../types";
import { Avatar } from "./AgentRail";
import { ArrowRight, ChevronRight, PullRequestIcon, ShieldIcon, ToolIcon } from "./TeamIcons";

type Ev<K extends UiEvent["kind"]> = Extract<UiEvent, { kind: K }>;

/** Consecutive activity events are shown as one muted group. */
export type Row = { type: "event"; event: UiEvent } | { type: "activity"; id: string; events: Ev<"activity">[] };

export function groupRows(events: UiEvent[]): Row[] {
  const rows: Row[] = [];
  for (const e of events) {
    const prev = rows[rows.length - 1];
    if (e.kind === "activity") {
      if (prev?.type === "activity") prev.events.push(e);
      else rows.push({ type: "activity", id: e.id, events: [e] });
    } else rows.push({ type: "event", event: e });
  }
  return rows;
}

export function UserBubble({ text, pending }: { text: string; pending?: boolean }) {
  return (
    <div className="flex justify-end">
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-md rounded-br-[6px] bg-accent px-4 py-2.5 text-body text-on-accent shadow-glass sm:max-w-[75%] ${pending ? "opacity-70" : ""}`}
      >
        <span className="sr-only">You said: </span>
        {text}
        {pending && <span className="sr-only"> (sending)</span>}
      </div>
    </div>
  );
}

export function AgentBubble({ e, agent }: { e: Ev<"agent">; agent: TeamAgent | undefined }) {
  return (
    <article className="flex items-start gap-3" aria-label={`${e.agent}${agent ? `, ${agent.role}` : ""}`}>
      <Avatar agent={agent ?? { key: e.agent.toLowerCase(), persona: e.agent }} />
      <div
        style={agentVars(agent?.key ?? e.agent.toLowerCase())}
        className="glass-strong min-w-0 max-w-[92%] rounded-tl-[6px] border-l-[3px] !border-l-[var(--agent)] px-4 py-3 sm:max-w-[82%]"
      >
        <p className="mb-1 flex flex-wrap items-baseline gap-x-2 text-caption">
          <span className="font-semibold text-ink">{e.agent}</span>
          {agent && <span className="text-ink-2">{agent.role}</span>}
          <time className="text-ink-2 num" dateTime={e.at}>
            {timeLabel(e.at)}
          </time>
        </p>
        <Markdown text={e.text} className="text-body text-ink" />
      </div>
    </article>
  );
}

export function DelegationLine({ e, agents }: { e: Ev<"delegation">; agents: TeamAgent[] }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const firstLine = e.text.replace(/\s+/g, " ").trim();
  return (
    <div className="sm:pl-12">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panel}
        className="press group flex w-full min-h-11 sm:min-h-9 items-center gap-2 rounded-sm px-2 py-1 text-left text-caption text-ink-2 hover:bg-row-hover"
      >
        <ChevronRight className={`size-3.5 shrink-0 transition-transform duration-150 ${open ? "rotate-90" : ""}`} />
        <Avatar agent={byPersona(agents, e.from) ?? { key: e.from, persona: e.from }} size="sm" />
        <span className="shrink-0 font-medium text-ink">{e.from}</span>
        <ArrowRight className="size-3 shrink-0" />
        <span className="sr-only">to</span>
        <span className="shrink-0 font-medium text-ink">
          {e.to}
          {!open && ":"}
        </span>
        {!open && <span className="min-w-0 truncate">{firstLine}</span>}
      </button>
      {open && (
        <div id={panel} className="ml-6 mt-1 rounded-sm border border-divider bg-surface-subtle px-3 py-2 text-caption text-ink">
          <Markdown text={e.text} />
        </div>
      )}
    </div>
  );
}

const SHOW_LAST = 3;

export function ActivityGroup({ events }: { events: Ev<"activity">[] }) {
  const [open, setOpen] = useState(false);
  const hidden = Math.max(events.length - SHOW_LAST, 0);
  const shown = open ? events : events.slice(-SHOW_LAST);
  const panel = useId();
  return (
    <div className="pl-2 sm:pl-12" role="group" aria-label={`${events.length} work step${events.length === 1 ? "" : "s"}`}>
      <ul id={panel} className="space-y-0.5 border-l border-divider pl-3">
        {shown.map((a) => (
          <li key={a.id} className="flex items-start gap-2 text-caption text-ink-2">
            <ToolIcon className="mt-0.5 size-3 shrink-0 opacity-70" />
            <span className="min-w-0 break-words">
              <span className="font-medium">{a.agent}</span> · {a.text}
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panel}
          className="press mt-0.5 ml-1 min-h-11 sm:min-h-8 rounded-sm px-2 text-caption font-medium text-accent-text hover:bg-row-hover"
        >
          {open ? "Show fewer steps" : `Show ${hidden} earlier step${hidden === 1 ? "" : "s"}`}
        </button>
      )}
    </div>
  );
}

export function ApprovalCard({
  e,
  agent,
  onDecide,
}: {
  e: Ev<"approval">;
  agent: TeamAgent | undefined;
  onDecide: (toolUseId: string, allow: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState<null | "allow" | "deny">(null);
  const [decision, setDecision] = useState<null | boolean>(null);
  const [error, setError] = useState<string | null>(null);
  const resolved = e.resolved || decision !== null;
  const answeredRef = useRef<HTMLParagraphElement>(null);

  // After Allow/Deny the buttons disappear; move focus to the answer line so keyboard and
  // screen-reader users keep their place instead of landing at the top of the page.
  useEffect(() => {
    if (decision !== null) answeredRef.current?.focus();
  }, [decision]);

  async function decide(allow: boolean) {
    setBusy(allow ? "allow" : "deny");
    setError(null);
    try {
      await onDecide(e.toolUseId, allow);
      setDecision(allow);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't go through. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-label={`Approval needed from you for ${e.agent}`}
      className="glass-strong border-l-[3px] !border-l-accent p-4 sm:ml-12"
    >
      <p className="flex flex-wrap items-center gap-x-1.5 text-caption">
        <ShieldIcon className="size-4 shrink-0 text-accent-text" />
        <span className="font-semibold text-ink">{resolved ? "Approval answered" : `${e.agent} needs your OK`}</span>
        {agent && <span className="text-ink-2">· {e.agent}, {agent.role}</span>}
      </p>
      <Markdown text={e.text} className="mt-2 text-body text-ink" />
      {resolved ? (
        <p ref={answeredRef} tabIndex={-1} className="mt-3 inline-flex items-center gap-1.5 rounded-sm text-caption text-ink-2">
          <CheckIcon className="size-3.5 text-success" />
          {decision === null ? "Answered." : decision ? "You allowed this." : "You denied this."}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => decide(true)}
            disabled={busy !== null}
            className="press inline-flex h-11 min-w-24 items-center justify-center gap-2 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60"
          >
            {busy === "allow" && <Spinner className="size-4" />}Allow
          </button>
          <button
            type="button"
            onClick={() => decide(false)}
            disabled={busy !== null}
            className="press inline-flex h-11 min-w-24 items-center justify-center gap-2 rounded-sm border border-edge-strong bg-surface-raised px-4 font-medium text-ink hover:bg-row-hover disabled:opacity-60"
          >
            {busy === "deny" && <Spinner className="size-4" />}Deny
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-caption text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

export function PullRequestCard({ e, agent }: { e: Ev<"pull_request">; agent: TeamAgent | undefined }) {
  const href = safeHref(e.url);
  return (
    <section aria-label="Pull request opened" className="glass-strong p-4 sm:ml-12">
      <p className="flex flex-wrap items-center gap-x-1.5 text-caption">
        <PullRequestIcon className="size-4 shrink-0 text-success" />
        <span className="font-semibold text-success">Pull request opened by {e.agent}</span>
        {agent && <span className="text-ink-2">· {agent.role}</span>}
      </p>
      <p className="mt-1.5 text-callout font-semibold text-ink break-words">{e.title}</p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="press mt-3 inline-flex h-11 items-center gap-2 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
        >
          Open pull request on GitHub
          <ExternalIcon className="size-4" />
          <span className="sr-only"> (opens in new tab)</span>
        </a>
      ) : (
        <p className="mt-2 text-caption text-ink-2 break-all">{e.url}</p>
      )}
      <p className="mt-2 text-caption text-ink-2">Merge it on GitHub; Netlify shows a preview first.</p>
    </section>
  );
}

export function StatusLine({ e }: { e: Ev<"status"> }) {
  return (
    <p className="flex items-center gap-3 text-caption text-ink-2" role="note">
      <span className="h-px flex-1 bg-divider" aria-hidden="true" />
      <span className="max-w-[80%] text-center">{e.text}</span>
      <span className="h-px flex-1 bg-divider" aria-hidden="true" />
    </p>
  );
}
