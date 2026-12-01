import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { autocomplete, isAbort } from "../lib/api";
import { C6, FIELD, STATES } from "../lib/copy";
import type { AutocompleteResult, SearchType } from "../lib/types";
import type { Selection } from "../lib/urlState";
import { InfoTip } from "./InfoTip";
import { SearchIcon, Spinner, XIcon } from "./Icons";

interface Props {
  type: SearchType;
  selection: Selection | null;
  onSelect: (s: Selection) => void;
  onClear: () => void;
  announce: (msg: string) => void;
  inputRef: RefObject<HTMLInputElement>;
}

type Status = "idle" | "loading" | "done" | "error";
const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;
const MAX = 8;

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <strong className="font-semibold">{text.slice(i, i + q.length)}</strong>
      {text.slice(i + q.length)}
    </>
  );
}

/** WAI-ARIA combobox with listbox popup (Juno §2–4, Lumen §3b). */
export function SearchBox({ type, selection, onSelect, onClear, announce, inputRef }: Props) {
  const field = FIELD[type];
  const listId = useId();
  const helpId = useId();
  const [text, setText] = useState(selection?.label ?? "");
  const [results, setResults] = useState<AutocompleteResult[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [nonce, setNonce] = useState(0);
  const typed = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);

  // Programmatic changes (chip, URL, Back, type switch) set the text without searching.
  useEffect(() => {
    typed.current = false;
    setText(selection?.label ?? "");
    setOpen(false);
    setResults([]);
    setStatus("idle");
  }, [selection, type]);

  // Debounced, cancellable suggestions fetch.
  useEffect(() => {
    if (!typed.current) return;
    const q = text.trim();
    if (q.length < MIN_CHARS) {
      setStatus("idle");
      setResults([]);
      setOpen(false);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      setStatus("loading");
      setOpen(true);
      try {
        const r = (await autocomplete(type, q, ctrl.signal)).slice(0, MAX);
        if (ctrl.signal.aborted) return;
        setResults(r);
        setActive(-1);
        setStatus("done");
        announce(r.length ? `${r.length} suggestions available. Use up and down arrows to choose.` : "No matches");
      } catch (e) {
        if (isAbort(e) || ctrl.signal.aborted) return;
        setResults([]);
        setStatus("error");
        announce(STATES.suggestError);
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [text, type, nonce, announce]);

  // Click outside closes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Keep the active option in view.
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const choose = useCallback(
    (r: AutocompleteResult) => {
      typed.current = false;
      setOpen(false);
      setText(r.label);
      onSelect({ type, value: r.id, label: r.label });
    },
    [onSelect, type],
  );

  const showList = open && text.trim().length >= MIN_CHARS && status !== "idle";
  const hasOptions = status === "done" && results.length > 0;

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        if (text.trim().length < MIN_CHARS) return;
        e.preventDefault();
        if (!open) {
          setOpen(true);
          if (status === "idle") {
            typed.current = true;
            setNonce((n) => n + 1);
          }
          return;
        }
        if (!results.length) return;
        const d = e.key === "ArrowDown" ? 1 : -1;
        setActive((a) => (a < 0 ? (d > 0 ? 0 : results.length - 1) : (a + d + results.length) % results.length));
        return;
      }
      case "Enter": {
        if (!showList || !hasOptions) return;
        e.preventDefault();
        if (active >= 0) choose(results[active]);
        else if (results.length === 1) choose(results[0]);
        return;
      }
      case "Escape": {
        if (showList) {
          e.preventDefault();
          setOpen(false);
          return;
        }
        if (text) {
          e.preventDefault();
          typed.current = false;
          setText("");
          if (selection) onClear();
        }
        return;
      }
      case "Tab":
        setOpen(false);
        return;
    }
  };

  const clear = () => {
    typed.current = false;
    setText("");
    setResults([]);
    setStatus("idle");
    setOpen(false);
    if (selection) onClear();
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-2">
      <label htmlFor="search-input" className="inline-flex items-center gap-1 text-caption font-medium text-ink-2">
        {field.label}
        <InfoTip term={field.label} text={field.tip} align="start" />
      </label>
      <div ref={wrap} className="relative">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-2" />
        <input
          ref={inputRef}
          id="search-input"
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-opt-${active}` : undefined}
          aria-describedby={type === "recipient" ? helpId : undefined}
          placeholder={field.placeholder}
          value={text}
          onChange={(e) => {
            typed.current = true;
            setText(e.target.value);
            setActive(-1);
          }}
          onKeyDown={onKey}
          onFocus={() => {
            if (typed.current && results.length) setOpen(true);
          }}
          className={`h-12 w-full rounded-sm border bg-surface-raised pl-11 pr-11 text-callout text-ink shadow-[inset_0_1px_2px_rgb(15_23_42/0.06)] transition-[box-shadow,border-color] duration-[var(--duration-fast)] placeholder:text-ink-2 hover:border-ink-2/30 focus:border-ring focus:outline-none focus:ring-4 focus:ring-ring/20 ${
            status === "error" ? "border-danger ring-4 ring-danger/15" : "border-edge-strong"
          }`}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
          {status === "loading" ? (
            <span className="flex size-8 items-center justify-center text-ink-2">
              <Spinner className="size-4" />
              <span className="sr-only">Loading suggestions</span>
            </span>
          ) : text ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={clear}
              className="press relative flex size-8 items-center justify-center rounded-full text-ink-2 after:absolute after:-inset-1.5 after:content-[''] hover:bg-row-hover hover:text-ink"
            >
              <XIcon className="size-4" />
            </button>
          ) : null}
        </div>

        <ul
          id={listId}
          role="listbox"
          aria-label={`${field.label} suggestions`}
          hidden={!showList}
          className="glass-raised animate-pop-in absolute left-0 right-0 top-[calc(100%+8px)] z-30 max-h-[50vh] overflow-y-auto p-1.5 sm:max-h-80"
        >
          {status === "loading" && results.length === 0 &&
            [0, 1, 2].map((i) => (
              <li key={i} role="presentation" className="px-3 py-3">
                <div className="skeleton h-5" style={{ width: `${70 - i * 12}%` }} />
              </li>
            ))}
          {results.map((r, i) => (
            <li
              key={`${r.id}-${i}`}
              id={`${listId}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(r)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 text-body text-ink active:bg-accent active:text-on-accent ${
                i === active ? "bg-accent-soft" : ""
              }`}
            >
              <span className="min-w-0 truncate">
                <Highlight text={r.label} query={text} />
              </span>
              {r.sublabel && <span className="shrink-0 text-caption text-ink-2 tabular-nums">{r.sublabel}</span>}
            </li>
          ))}
          {status === "done" && results.length === 0 && (
            <li role="presentation" className="px-3 py-4 text-body text-ink-2">
              {STATES.suggestNone(text.trim())}
            </li>
          )}
          {status === "error" && (
            <li role="presentation" className="flex flex-wrap items-center justify-between gap-2 px-3 py-4 text-body text-danger">
              {STATES.suggestError}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  typed.current = true;
                  setNonce((n) => n + 1);
                }}
                className="font-medium text-accent-text hover:underline"
              >
                {STATES.retry}
              </button>
            </li>
          )}
        </ul>
      </div>
      {type === "recipient" && (
        <p id={helpId} className="text-caption text-ink-2">
          {C6}
        </p>
      )}
    </div>
  );
}
