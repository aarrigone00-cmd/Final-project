import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, isAbort, search } from "./lib/api";
import { C2, FIELD, STATES } from "./lib/copy";
import { fyLabel, moneySpoken, count } from "./lib/format";
import type { SearchResponse, SearchType } from "./lib/types";
import { buildUrl, IN_PROGRESS_FY, readUrl, type Selection } from "./lib/urlState";
import { AwardsTable } from "./components/AwardsTable";
import { Background } from "./components/Background";
import { ExampleChips } from "./components/ExampleChips";
import { FySelect } from "./components/FySelect";
import { Footer, Header } from "./components/Header";
import { AlertIcon, CheckIcon, LinkIcon } from "./components/Icons";
import { SearchBox } from "./components/SearchBox";
import { SegmentedControl } from "./components/SegmentedControl";
import { ErrorPanel, FirstScreen, NoResults, ResultsSkeleton } from "./components/States";
import { SummaryCards } from "./components/SummaryCards";
import { Toast, type ToastMsg } from "./components/Toast";
import { TopList } from "./components/TopList";
import { YearChart } from "./components/YearChart";

type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; data: SearchResponse; key: number }
  | { kind: "empty"; data: SearchResponse }
  | { kind: "error"; message: string; status: number | null };

const DOD = "Department of Defense";

export default function App() {
  const initial = useRef(readUrl()).current;
  const [type, setType] = useState<SearchType>(initial.type);
  const [selection, setSelection] = useState<Selection | null>(initial.selection);
  const [fy, setFy] = useState(initial.fy);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>(initial.selection ? { kind: "loading" } : { kind: "idle" });
  const [retrying, setRetrying] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [slow, setSlow] = useState(false);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const [alertMsg, setAlertMsg] = useState("");
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** Element focused when a focus-moving request started; null = don't move focus. */
  const focusFrom = useRef<Element | null>(null);
  const resultKey = useRef(0);
  /** FY of the chart bar that started a refine; its replacement bar gets focus after reload (bug #1). */
  const focusBarFy = useRef<number | null>(null);

  const announce = useCallback((msg: string) => {
    setLive("");
    window.setTimeout(() => setLive(msg), 50);
  }, []);

  const requestFocusAfterLoad = () => {
    focusFrom.current = document.activeElement ?? document.body;
  };

  // ---- Fetch results whenever selection / FY / retry changes ----
  useEffect(() => {
    if (!selection) {
      setPhase({ kind: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setAlertMsg("");
    setShowSkeleton(false);
    setSlow(false);
    setPhase((p) => (retrying && p.kind === "error" ? p : { kind: "loading" }));
    const tSkel = window.setTimeout(() => {
      setShowSkeleton(true);
      announce(`Loading contract data for ${selection.label}, ${fyLabel(fy)}.`);
    }, 150);
    const tSlow = window.setTimeout(() => setSlow(true), 4000);

    search({ type: selection.type, value: selection.value, label: selection.label, fy }, ctrl.signal)
      .then((data) => {
        if (data.asOf) setAsOf(data.asOf);
        const empty = (data.awards?.length ?? 0) === 0 && (data.summary?.awardCount ?? 0) === 0;
        if (empty) {
          setPhase({ kind: "empty", data });
          announce(`No contract awards found for ${selection.label} in ${fyLabel(fy)}.`);
        } else {
          resultKey.current += 1;
          setPhase({ kind: "success", data, key: resultKey.current });
          announce(
            `Results loaded: ${moneySpoken(data.summary.totalObligated)} committed across ${count(data.summary.awardCount)} contracts.`,
          );
        }
      })
      .catch((e) => {
        if (isAbort(e) || ctrl.signal.aborted) return;
        const err = e instanceof ApiError ? e : new ApiError(STATES.errorFallback, null);
        setPhase({ kind: "error", message: err.message, status: err.status });
        setAlertMsg("Couldn't load data. Try again button available.");
      })
      .finally(() => {
        if (ctrl.signal.aborted) return;
        window.clearTimeout(tSkel);
        window.clearTimeout(tSlow);
        setRetrying(false);
        setShowSkeleton(false);
        setSlow(false);
      });

    return () => {
      ctrl.abort();
      window.clearTimeout(tSkel);
      window.clearTimeout(tSlow);
    };
    // `retrying` is read only at start; it must not re-trigger the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, fy, attempt, announce]);

  // ---- Move focus to the results/no-results/error heading once rendered ----
  useEffect(() => {
    if (phase.kind === "loading" || phase.kind === "idle" || !focusFrom.current) return;
    const from = focusFrom.current;
    focusFrom.current = null;
    const barFy = focusBarFy.current;
    focusBarFy.current = null;
    const now = document.activeElement;
    // Don't steal focus if the user moved somewhere else meanwhile.
    if (now === from || now === document.body || now === null) {
      const bar =
        phase.kind === "success" && barFy !== null
          ? document.querySelector<HTMLButtonElement>(`#chart-title ~ * button[data-fy="${barFy}"]`)
          : null;
      (bar ?? headingRef.current)?.focus();
    }
  }, [phase]);

  // ---- Back / Forward ----
  useEffect(() => {
    const onPop = () => {
      const s = readUrl();
      setType(s.type);
      setSelection(s.selection);
      setFy(s.fy);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // ---- Actions ----
  const select = useCallback(
    (s: Selection) => {
      requestFocusAfterLoad();
      setType(s.type);
      setSelection(s);
      setFallbackUrl(null);
      window.history.pushState(null, "", buildUrl(s, fy, s.type));
    },
    [fy],
  );

  const clear = useCallback(() => {
    setSelection(null);
    setFallbackUrl(null);
    window.history.pushState(null, "", buildUrl(null, fy, type));
  }, [fy, type]);

  const changeType = (t: SearchType) => {
    if (t === type) return;
    setType(t);
    if (selection) {
      setSelection(null);
      window.history.pushState(null, "", buildUrl(null, fy, t));
    } else {
      window.history.replaceState(null, "", buildUrl(null, fy, t));
    }
  };

  const changeFy = (y: number) => {
    setFy(y);
    window.history.replaceState(null, "", buildUrl(selection, y, type));
  };

  const pickYearFromPanel = (y: number) => {
    requestFocusAfterLoad();
    changeFy(y);
  };

  /** Chart bar picked (click or Enter): reload, then focus the same year's bar in the new chart. */
  const pickYearFromChart = (y: number) => {
    requestFocusAfterLoad();
    focusBarFy.current = y;
    changeFy(y);
  };

  const retry = () => {
    requestFocusAfterLoad();
    setRetrying(true);
    setAttempt((a) => a + 1);
  };

  const showToast = (text: string, tone: ToastMsg["tone"]) => {
    const t = { id: Date.now(), text, tone };
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur?.id === t.id ? null : cur)), 3000);
  };

  const copyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      showToast(STATES.toastCopied, "success");
      setFallbackUrl(null);
    } catch {
      showToast(STATES.toastFailed, "error");
      setFallbackUrl(url);
    }
  };

  // ---- Derived ----
  const data = phase.kind === "success" ? phase.data : null;
  const dod =
    !!data &&
    ((selection?.type === "agency" && selection.value === DOD) ||
      (data.top.kind === "agency" && data.top.items.some((i) => i.name === DOD)));
  const busy = phase.kind === "loading" || retrying;

  const copyButton = (extra: string) => (
    <button
      type="button"
      onClick={copyLink}
      className={`press h-10 items-center gap-2 rounded-sm border border-edge-strong bg-surface-raised px-4 text-body font-medium shadow-segment hover:bg-accent-soft ${
        copied ? "text-success" : "text-accent-text"
      } ${extra}`}
    >
      {copied ? <CheckIcon className="size-4" /> : <LinkIcon className="size-4" />}
      {copied ? STATES.copied : STATES.copy}
    </button>
  );

  return (
    <div className="relative isolate min-h-screen overflow-x-clip">
      <Background />
      <div className="mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8">
        <Header asOf={asOf} />

        <main className="space-y-6 lg:space-y-8">
          {/* Search panel */}
          <section aria-label="Search" className="glass glass-lg space-y-5 p-8 max-sm:rounded-md max-sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <SegmentedControl value={type} onChange={changeType} />
              <FySelect value={fy} onChange={changeFy} />
            </div>
            <SearchBox
              type={type}
              selection={selection}
              onSelect={select}
              onClear={clear}
              announce={announce}
              inputRef={inputRef}
            />
            {!selection && <ExampleChips onPick={select} />}
          </section>

          {/* FY2026 banner (C2) */}
          {selection && fy === IN_PROGRESS_FY && (
            <div role="note" className="glass flex items-start gap-3 rounded-sm p-4 text-body text-ink">
              <AlertIcon className="mt-0.5 size-5 shrink-0 text-accent-text" />
              <p>{C2}</p>
            </div>
          )}

          {/* Results area */}
          <section aria-label="Results" aria-busy={busy} className="min-h-[200px]">
            {phase.kind === "idle" && <FirstScreen />}

            {phase.kind === "loading" && <ResultsSkeleton visible={showSkeleton} slow={slow} />}

            {phase.kind === "error" && (
              <div data-error-panel>
                <ErrorPanel
                  message={phase.message}
                  status={phase.status}
                  retrying={retrying}
                  onRetry={retry}
                  headingRef={headingRef}
                />
              </div>
            )}

            {phase.kind === "empty" && selection && (
              <NoResults selection={selection} fy={fy} onFy={pickYearFromPanel} onPick={select} headingRef={headingRef} />
            )}

            {phase.kind === "success" && selection && data && (
              <div key={phase.key} className="space-y-6">
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <h2 ref={headingRef} tabIndex={-1} className="text-title font-semibold text-ink">
                      {selection.label}
                      <span className="sr-only"> · {fyLabel(fy)} · Contracts</span>
                    </h2>
                    <p className="text-caption text-ink-2">
                      {fyLabel(fy)} · {FIELD[selection.type].noun} · Contracts only
                    </p>
                  </div>
                  {copyButton("hidden sm:inline-flex shrink-0")}
                </div>

                <SummaryCards summary={data.summary} fy={fy} dod={dod} />
                {copyButton("inline-flex w-full justify-center h-11 sm:hidden")}
                {fallbackUrl && (
                  <label className="block text-caption text-ink-2">
                    Link to this search
                    <input
                      readOnly
                      value={fallbackUrl}
                      autoFocus
                      onFocus={(e) => e.currentTarget.select()}
                      className="mt-1 h-10 w-full rounded-sm border border-edge-strong bg-surface-raised px-3 text-body text-ink"
                    />
                  </label>
                )}

                <div className="grid grid-cols-12 gap-4 lg:gap-6">
                  <div className="col-span-12 lg:col-span-7">
                    <YearChart byYear={data.byYear} fy={fy} onPickYear={pickYearFromChart} />
                  </div>
                  <div className="col-span-12 lg:col-span-5">
                    <TopList top={data.top} fy={fy} total={data.summary.totalObligated} />
                  </div>
                </div>

                <AwardsTable awards={data.awards} fy={fy} />
              </div>
            )}
          </section>
        </main>

        <Footer />
      </div>

      <div aria-live="polite" className="sr-only">
        {live}
      </div>
      <div role="alert" className="sr-only">
        {alertMsg}
      </div>
      <Toast toast={toast} />
    </div>
  );
}
