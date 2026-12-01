import { useEffect, useId, useRef, useState } from "react";
import { InfoIcon } from "./Icons";

interface Props {
  /** Short name of the term, used in the button's accessible name: "About Fiscal year" */
  term: string;
  text: string;
  align?: "start" | "center" | "end";
  className?: string;
  tone?: "default" | "danger";
  /** "bottom" for spots where the top would be clipped (e.g. table headers in a scroll container). */
  side?: "top" | "bottom";
}

const ALIGN = {
  start: "left-[-8px]",
  center: "left-1/2 -translate-x-1/2",
  end: "right-[-8px]",
};

/** Jargon tooltip (Juno §12): hover after 300ms, focus/tap instantly, Escape closes. */
export function InfoTip({ term, text, align = "center", className = "", tone = "default", side = "top" }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <span ref={wrap} className={`relative inline-flex align-middle ${className}`}>
      <button
        type="button"
        aria-label={`About ${term}`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        className={`relative inline-flex size-5 items-center justify-center rounded-full after:absolute after:-inset-3 after:content-[''] hover:text-ink ${
          tone === "danger" ? "text-danger" : "text-ink-2"
        }`}
        onMouseEnter={() => {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setOpen(true), 300);
        }}
        onMouseLeave={() => {
          window.clearTimeout(timer.current);
          setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <InfoIcon className="size-4" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`glass-raised animate-fade-in absolute ${side === "top" ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]"} z-40 w-max max-w-[min(18rem,calc(100vw-2rem))] whitespace-normal rounded-sm px-3 py-2 text-left text-caption font-normal normal-case tracking-normal text-ink ${ALIGN[align]}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
