import { useReducedMotion } from "../hooks/useReducedMotion";
import { C7, STATES } from "../lib/copy";
import { fyLabel } from "../lib/format";
import type { Selection } from "../lib/urlState";
import { FY_OPTIONS } from "../lib/urlState";
import { ExampleChips } from "./ExampleChips";
import { AlertIcon, LensIcon, SearchXIcon, Spinner } from "./Icons";
import type { RefObject } from "react";

/** Skeletons in the exact shape of the results (Juno §7, Lumen §6–9). */
export function ResultsSkeleton({ visible, slow }: { visible: boolean; slow: boolean }) {
  return (
    <div className={`space-y-6 transition-opacity duration-150 ${visible ? "opacity-100" : "opacity-0"}`} aria-hidden="true">
      <div className="space-y-2">
        <div className="skeleton h-7 w-72 max-w-full" />
        <div className="skeleton h-4 w-40" />
        {slow && <p className="pt-1 text-caption text-ink-2">{STATES.slow}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:gap-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass flex flex-col gap-2 p-6 max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:p-5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-1 h-9 w-36 max-sm:mt-0 max-sm:h-7 max-sm:w-24" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        <div className="glass-strong col-span-12 p-6 max-sm:p-5 lg:col-span-7">
          <div className="skeleton h-5 w-56" />
          <div className="mt-6 flex h-[200px] items-end justify-around gap-4 sm:h-[240px]">
            {[40, 60, 50, 75, 65].map((h, i) => (
              <div key={i} className="skeleton w-[8%] min-w-4 rounded-b-none rounded-t-[8px]" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
        <div className="glass-strong col-span-12 space-y-3 p-6 max-sm:p-5 lg:col-span-5">
          <div className="skeleton mb-4 h-5 w-48" />
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="skeleton h-4" style={{ width: `${90 - i * 5}%` }} />
              <div className="skeleton h-1.5" />
            </div>
          ))}
        </div>
      </div>
      <div className="glass-strong overflow-hidden">
        <div className="px-6 pb-4 pt-6">
          <div className="skeleton h-5 w-80 max-w-full" />
        </div>
        {Array.from({ length: 8 }, (_, r) => (
          <div key={r} className="flex gap-4 border-t border-divider px-6 py-3.5">
            {[8, 24, 40, 32, 16, 20].map((w, i) => (
              <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FirstScreen() {
  return (
    <div className="glass animate-fade-in p-10 text-center max-sm:p-6">
      <LensIcon className="mx-auto size-10 text-accent-text" />
      <h2 className="mt-4 text-title font-semibold text-ink">{STATES.firstTitle}</h2>
      <p className="mx-auto mt-2 max-w-[44ch] text-body text-ink-2">{STATES.firstBody}</p>
    </div>
  );
}

interface NoResultsProps {
  selection: Selection;
  fy: number;
  onFy: (fy: number) => void;
  onPick: (s: Selection) => void;
  headingRef: RefObject<HTMLHeadingElement>;
}

export function NoResults({ selection, fy, onFy, onPick, headingRef }: NoResultsProps) {
  const neighbours = [fy - 1, fy + 1].filter((y) => (FY_OPTIONS as readonly number[]).includes(y));
  return (
    <div className="glass animate-fade-in space-y-5 p-10 text-center max-sm:p-6">
      <SearchXIcon className="mx-auto size-10 text-ink-2" />
      <h2 ref={headingRef} tabIndex={-1} className="text-title font-semibold text-ink">
        No results for “{selection.label}”
      </h2>
      <p className="mx-auto max-w-[52ch] text-body text-ink-2">{C7(selection.label, fy)}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {neighbours.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => onFy(y)}
            className="press h-11 rounded-sm border border-edge-strong bg-surface-raised px-4 text-body font-medium text-accent-text shadow-segment hover:bg-accent-soft"
          >
            Try {fyLabel(y)}
          </button>
        ))}
      </div>
      <div className="flex justify-center pt-1">
        <ExampleChips onPick={onPick} />
      </div>
    </div>
  );
}

interface ErrorProps {
  message: string;
  status: number | null;
  retrying: boolean;
  onRetry: () => void;
  headingRef: RefObject<HTMLHeadingElement>;
}

export function ErrorPanel({ message, status, retrying, onRetry, headingRef }: ErrorProps) {
  const reduced = useReducedMotion();
  return (
    <div className="glass animate-fade-in border-danger/40 p-8 max-sm:p-6">
      <div className="flex gap-4 max-sm:flex-col">
        <AlertIcon className="size-8 shrink-0 text-danger" />
        <div className="space-y-3">
          <h2 ref={headingRef} tabIndex={-1} className="text-title font-semibold text-ink">
            {STATES.errorTitle}
          </h2>
          <p className="max-w-[60ch] text-body text-ink-2">{message}</p>
          <p className="text-body text-ink-2">Your search and fiscal year are kept, so you don't need to retype anything.</p>
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="press inline-flex h-11 items-center gap-2 rounded-sm bg-accent px-5 font-semibold text-on-accent shadow-segment hover:bg-accent-hover active:bg-accent-pressed disabled:cursor-progress disabled:opacity-80"
          >
            {retrying && !reduced && <Spinner className="size-4" />}
            {retrying ? STATES.retrying : STATES.retry}
          </button>
          {status !== null && (
            <details className="text-caption text-ink-2">
              <summary className="cursor-pointer rounded-[4px]">Details</summary>
              <p className="mt-1">The data service answered with status code {status}.</p>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
