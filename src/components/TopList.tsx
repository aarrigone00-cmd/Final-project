import { useReducedMotion } from "../hooks/useReducedMotion";
import { C4, TOP } from "../lib/copy";
import { money, moneyFull } from "../lib/format";
import type { TopBreakdown } from "../lib/types";
import { InfoTip } from "./InfoTip";

/** Top-10 ranked list with proportional bars (Grant §2, Juno §10, Lumen §8). Rows are not clickable in v1. */
export function TopList({ top, fy, total }: { top: TopBreakdown; fy: number; total: number }) {
  const reduced = useReducedMotion();
  const copy = TOP[top.kind];
  const items = top.items.slice(0, 10);
  const max = Math.max(0, ...items.map((i) => i.amount));

  return (
    <section aria-labelledby="top-title" className="glass-strong p-6 max-sm:p-5">
      <h3 id="top-title" className="inline-flex items-center gap-1 text-callout font-semibold text-ink">
        {copy.title(fy)}
        <InfoTip term={copy.title(fy)} text={copy.tip} align="end" />
      </h3>
      <p className="text-caption text-ink-2">Share of this year's total in each row</p>
      {items.length === 0 ? (
        <p className="py-8 text-center text-body text-ink-2">{copy.empty}</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((it, i) => {
            const width = max > 0 ? (Math.max(0, it.amount) / max) * 100 : 0;
            const share = total > 0 ? Math.round((it.amount / total) * 100) : null;
            return (
              <li key={`${it.name}-${i}`} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 gap-y-1.5">
                <span className="text-caption font-semibold text-ink-2 tabular-nums">{i + 1}</span>
                <span className="truncate text-body font-medium text-ink" title={it.name}>
                  {it.name}
                </span>
                <span className="inline-flex items-center justify-end gap-1 text-right text-body font-semibold text-ink tabular-nums" title={moneyFull(it.amount)}>
                  {it.amount < 0 && <InfoTip term="negative amounts" text={C4} align="end" />}
                  {money(it.amount)}
                  <span className="sr-only"> ({moneyFull(it.amount)})</span>
                </span>
                <div className="col-start-2 h-1.5 overflow-hidden rounded-pill bg-bar-track" aria-hidden="true">
                  <div
                    className={`h-full rounded-pill ${i === 0 ? "bg-bar-selected" : "bg-bar"} ${reduced ? "" : "bar-fill"}`}
                    style={{ width: `${width}%`, animationDelay: `${i * 30}ms` }}
                  />
                </div>
                <span className="text-right text-caption text-ink-2 tabular-nums">
                  {share === null ? (
                    ""
                  ) : it.amount < 0 ? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">No share of total (reduction)</span>
                    </>
                  ) : share < 1 && it.amount > 0 ? (
                    "<1% of total"
                  ) : (
                    `${share}% of total`
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
