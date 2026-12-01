import { useEffect, useRef, useState, type FormEvent } from "react";
import { Spinner } from "../../components/Icons";
import { teamApi, TeamApiError } from "../api";
import { LockIcon } from "./TeamIcons";

export function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await teamApi.login(password);
      onDone();
    } catch (err) {
      const msg =
        err instanceof TeamApiError && err.status === 401
          ? "That password didn't match. Try again."
          : err instanceof Error
            ? err.message
            : "Couldn't sign in.";
      setError(msg);
      setBusy(false);
      inputRef.current?.select();
    }
  }

  return (
    <main className="grid min-h-[calc(100dvh-64px)] place-items-center px-4 py-10">
      <form onSubmit={submit} className="glass glass-lg w-full max-w-sm p-6 sm:p-8" aria-labelledby="login-title" noValidate>
        <span className="mb-4 grid size-11 place-items-center rounded-pill bg-accent-soft text-accent-text">
          <LockIcon className="size-5" />
        </span>
        <h1 id="login-title" className="text-title font-semibold text-ink">
          Team page
        </h1>
        <p className="mt-1 text-body text-ink-2">Talk with Atlas and the specialists who build Contract Lens.</p>
        <label htmlFor="team-password" className="mt-6 block text-caption font-medium text-ink">
          Password
        </label>
        <input
          ref={inputRef}
          id="team-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "login-error" : undefined}
          className="mt-1.5 h-11 w-full rounded-sm border border-edge-strong bg-surface-strong px-3 text-body text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus-visible:outline-2 focus-visible:outline-ring"
        />
        {error && (
          <p id="login-error" role="alert" className="mt-2 text-caption text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={!password || busy}
          className="press mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-accent font-medium text-on-accent hover:bg-accent-hover active:bg-accent-pressed disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy && <Spinner className="size-4" />}
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="mt-4 text-caption text-ink-2">You'll stay signed in on this device for 30 days.</p>
      </form>
    </main>
  );
}
