import { useEffect, useRef, useState } from "react";
import { AlertIcon, CheckIcon, Spinner } from "../../components/Icons";
import { teamApi, TeamApiError } from "../api";
import { ENV_NAMES, type TeamStatus } from "../types";
import { SparkIcon } from "./TeamIcons";

/** Upper bound on automatic rounds (each is one ~10 s function call). */
const MAX_ROUNDS = 12;
/** Stop after this many rounds in a row that made no progress. */
const MAX_STALLS = 2;

/** Plain-language list of missing Netlify environment variables, from `status.configured`. */
export function missingEnv(configured: TeamStatus["configured"] | undefined): string[] {
  if (!configured) return [];
  return (Object.keys(ENV_NAMES) as (keyof typeof ENV_NAMES)[]).filter((k) => !configured[k]).map((k) => ENV_NAMES[k]);
}

export function Setup({
  status,
  serverMessage,
  onReady,
  onAuthLost,
}: {
  status: TeamStatus | null;
  /** 503 message from the server, if the status call itself failed. */
  serverMessage: string | null;
  onReady: () => void;
  onAuthLost: () => void;
}) {
  const total = status?.agents.length || 10;
  const missing = missingEnv(status?.configured);
  const blocked = missing.length > 0 || !!serverMessage;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus(), []);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      // Setup resumes where it left off; keep clicking for the user while rounds make progress.
      // Progress = agents the server reports as `ready: true` (the list always has all of them).
      let last = -1;
      let stalls = 0;
      let lastError: string | undefined;
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const res = await teamApi.setup();
        if (res.ready) {
          setDone(total);
          onReady();
          return;
        }
        const n = Array.isArray(res.agents) ? res.agents.filter((a) => a?.ready === true).length : 0;
        setDone(Math.min(n, total));
        lastError = typeof res.error === "string" && res.error.trim() ? res.error : undefined;
        // The first round may only create the shared environment (no agent ready yet), so
        // allow a couple of rounds without new agents before giving up — sooner if the server
        // reported a problem.
        if (n > last) stalls = 0;
        else stalls++;
        last = Math.max(last, n);
        if (stalls >= (lastError ? 1 : MAX_STALLS)) break;
      }
      setError(
        lastError ??
          "Setup is taking longer than expected. Press the button again to continue where it left off.",
      );
    } catch (e) {
      if (e instanceof TeamApiError && e.status === 401) return onAuthLost();
      setError(e instanceof Error ? e.message : "Setup failed. Press the button again to continue.");
    } finally {
      setBusy(false);
    }
  }

  const pct = Math.round((done / total) * 100);

  return (
    <main className="grid min-h-[calc(100dvh-64px)] place-items-center px-4 py-10">
      <section className="glass glass-lg w-full max-w-md p-6 sm:p-8" aria-labelledby="setup-title">
        <span className="mb-4 grid size-11 place-items-center rounded-pill bg-accent-soft text-accent-text">
          <SparkIcon className="size-5" />
        </span>
        <h1 id="setup-title" ref={headingRef} tabIndex={-1} className="text-title font-semibold text-ink outline-none">
          Set up the team
        </h1>

        {blocked ? (
          <div role="alert" className="mt-4 rounded-sm border border-danger/30 bg-danger-soft p-4 text-body text-ink">
            <p className="flex items-start gap-2 font-medium">
              <AlertIcon className="mt-0.5 size-4 shrink-0 text-danger" />
              The team can't start until a few settings are added in Netlify.
            </p>
            {missing.length > 0 && (
              <>
                <p className="mt-2 text-ink-2">
                  In Netlify, open <strong className="font-semibold text-ink">Site configuration → Environment variables</strong> and
                  add:
                </p>
                <ul className="mt-2 space-y-1">
                  {missing.map((m) => (
                    <li key={m}>
                      <code className="rounded-[6px] bg-row-hover px-1.5 py-0.5 font-mono text-caption">{m}</code>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-caption text-ink-2">Then redeploy the site and reload this page.</p>
              </>
            )}
            {serverMessage && missing.length === 0 && <p className="mt-2 text-ink-2">{serverMessage}</p>}
          </div>
        ) : (
          <>
            <p className="mt-1 text-body text-ink-2">
              This creates Atlas and the {Math.max(total - 1, 0)} specialists on Anthropic so they're ready to chat. It takes
              under a minute and only needs to happen once (or after the team's instructions change).
            </p>
            <div className="mt-6" aria-hidden={!busy && done === 0}>
              <div
                role="progressbar"
                aria-label="Team setup progress"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                aria-valuetext={`${done} of ${total} agents ready`}
                className="h-2 overflow-hidden rounded-pill bg-bar-track"
              >
                <div
                  className="h-full origin-left rounded-pill bg-accent transition-transform duration-500 ease-out"
                  style={{ transform: `scaleX(${busy && done === 0 ? 0.06 : done / total})` }}
                />
              </div>
              <p className="mt-2 text-caption text-ink-2 num" aria-live="polite">
                {busy ? `Setting up… ${done} of ${total} agents ready (${pct}%)` : done > 0 ? `${done} of ${total} agents ready` : " "}
              </p>
            </div>
            {error && (
              <p role="alert" className="mt-3 flex items-start gap-2 text-caption text-danger">
                <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="press mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-accent font-medium text-on-accent hover:bg-accent-hover active:bg-accent-pressed disabled:cursor-progress disabled:opacity-70"
            >
              {busy ? <Spinner className="size-4" /> : done === total ? <CheckIcon className="size-4" /> : null}
              {busy ? "Setting up the team…" : done > 0 ? "Continue setup" : "Set up the team"}
            </button>
          </>
        )}
      </section>
    </main>
  );
}
