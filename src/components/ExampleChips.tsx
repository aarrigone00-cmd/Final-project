import { useId } from "react";
import { EXAMPLES } from "../lib/copy";
import type { Selection } from "../lib/urlState";

/** "Try an example" chips (Grant §4, Juno §6, Lumen §3d). */
export function ExampleChips({ onPick, current }: { onPick: (s: Selection) => void; current?: Selection | null }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 max-sm:flex-col max-sm:items-start">
      <span id={id} className="shrink-0 text-caption text-ink-2">
        Try an example:
      </span>
      <div
        role="group"
        aria-labelledby={id}
        className="no-scrollbar flex flex-wrap gap-2 max-sm:-mx-5 max-sm:w-[calc(100%+2.5rem)] max-sm:snap-x max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-1"
      >
        {EXAMPLES.map((ex) => {
          const isCurrent = current?.type === ex.type && current.value === ex.value;
          return (
            <button
              key={ex.value}
              type="button"
              onClick={() => onPick({ type: ex.type, value: ex.value, label: ex.label })}
              className={`lift relative h-8 shrink-0 snap-start whitespace-nowrap rounded-pill border px-3.5 text-caption font-medium backdrop-blur-[var(--blur-glass-sm)] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] ${
                isCurrent
                  ? "border-transparent bg-accent text-on-accent"
                  : "border-edge bg-surface-subtle text-ink hover:bg-surface-raised hover:shadow-segment"
              }`}
            >
              {ex.chip}
            </button>
          );
        })}
      </div>
    </div>
  );
}
