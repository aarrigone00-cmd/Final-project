import { useState } from "react";
import { Spinner } from "../../components/Icons";
import { usd } from "../agents";
import type { SessionStatus } from "../types";
import { StopIcon } from "./TeamIcons";

const LABEL: Record<SessionStatus, string> = {
  working: "Working…",
  waiting: "Waiting for you",
  needs_approval: "Needs your approval",
  budget_reached: "Budget reached",
  ended: "Conversation ended",
  error: "Something went wrong",
};

const HINT: Partial<Record<SessionStatus, string>> = {
  needs_approval: "Scroll to the card above and choose Allow or Deny.",
  budget_reached: "This conversation hit its spending cap. Start a new one to continue.",
  error: "Try sending your message again, or start a new conversation.",
};

const DOT: Record<SessionStatus, string> = {
  working: "bg-accent",
  waiting: "bg-success",
  needs_approval: "bg-[var(--blob-4)]",
  budget_reached: "bg-danger",
  ended: "bg-bar",
  error: "bg-danger",
};

export function StatusBar({
  status,
  costUsd,
  onStop,
}: {
  status: SessionStatus | null;
  costUsd: number | null;
  onStop: () => Promise<void>;
}) {
  const [stopping, setStopping] = useState(false);
  if (!status) return null;
  const hint = HINT[status];
  async function stop() {
    setStopping(true);
    try {
      await onStop();
    } finally {
      setStopping(false);
    }
  }
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-1 text-caption">
      <p className="flex items-center gap-2 font-medium text-ink" role="status" aria-live="polite">
        {status === "working" ? (
          <Spinner className="size-3.5 text-accent-text" />
        ) : (
          <span aria-hidden="true" className={`size-2 rounded-pill ${DOT[status]}`} />
        )}
        {LABEL[status]}
      </p>
      {hint && <p className="text-ink-2">{hint}</p>}
      <span className="ml-auto flex items-center gap-3">
        {costUsd !== null && (
          <span className="text-ink-2 num" title="Model and sandbox cost of this conversation so far">
            Cost so far <span className="font-medium text-ink">{usd(costUsd)}</span>
          </span>
        )}
        {status === "working" && (
          <button
            type="button"
            onClick={stop}
            disabled={stopping}
            className="press inline-flex h-11 items-center sm:h-9 gap-1.5 rounded-pill border border-edge-strong bg-surface-raised px-3 font-medium text-ink hover:bg-row-hover disabled:opacity-60"
          >
            {stopping ? <Spinner className="size-3.5" /> : <StopIcon className="size-3.5" />}
            Stop
          </button>
        )}
      </span>
    </div>
  );
}
