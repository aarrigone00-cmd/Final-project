import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { SearchType } from "../lib/types";
import { SEARCH_BY, TYPE_OPTIONS } from "../lib/copy";
import { InfoTip } from "./InfoTip";

interface Props {
  value: SearchType;
  onChange: (t: SearchType) => void;
}

/** Search-type radiogroup with a sliding thumb (Juno §1, Lumen §3a). Roving tabindex. */
export function SegmentedControl({ value, onChange }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const idx = TYPE_OPTIONS.findIndex((o) => o.type === value);

  useLayoutEffect(() => {
    const measure = () => {
      const b = refs.current[idx];
      if (b) setThumb({ x: b.offsetLeft, w: b.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    return () => ro.disconnect();
  }, [idx]);

  const onKey = (e: KeyboardEvent) => {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (idx + delta + TYPE_OPTIONS.length) % TYPE_OPTIONS.length;
    onChange(TYPE_OPTIONS[next].type);
    refs.current[next]?.focus();
  };

  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-auto">
      <span id="search-by-label" className="inline-flex items-center gap-1 text-caption font-medium text-ink-2">
        {SEARCH_BY.label}
        <InfoTip term={SEARCH_BY.label} text={SEARCH_BY.tip} align="start" />
      </span>
      <div className="flex items-center gap-1">
        <div
          ref={track}
          role="radiogroup"
          aria-labelledby="search-by-label"
          onKeyDown={onKey}
          className="relative flex w-full rounded-sm border border-edge-strong bg-surface-subtle p-1 sm:inline-flex sm:w-auto"
        >
          {thumb && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-0 rounded-[9px] bg-surface-raised shadow-segment transition-[transform,width] duration-[var(--duration-base)] ease-[var(--ease-spring)]"
              style={{ transform: `translateX(${thumb.x}px)`, width: thumb.w }}
            />
          )}
          {TYPE_OPTIONS.map((o, i) => {
            const checked = o.type === value;
            return (
              <button
                key={o.type}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => onChange(o.type)}
                className={`press relative z-10 h-9 min-h-9 max-sm:h-11 max-sm:min-h-11 flex-1 whitespace-nowrap rounded-[9px] px-3 text-body transition-colors duration-[var(--duration-fast)] active:scale-[0.97] sm:flex-none sm:px-4 ${
                  checked ? "font-semibold text-ink" : "font-medium text-ink-2 hover:text-ink"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
