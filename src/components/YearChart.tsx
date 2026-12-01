import { useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { CHART } from "../lib/copy";
import { fyLabel, money, moneyAxis, moneyFull, moneySpoken } from "../lib/format";
import type { YearAmount } from "../lib/types";
import { FY_OPTIONS, IN_PROGRESS_FY } from "../lib/urlState";

function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

/** Hand-built bar chart: selected FY and the 4 before it (Grant §2, Juno §9, Lumen §7). */
export function YearChart({ byYear, fy, onPickYear }: { byYear: YearAmount[]; fy: number; onPickYear: (fy: number) => void }) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const map = new Map(byYear.map((y) => [y.fy, y.amount]));
  const years = [fy - 4, fy - 3, fy - 2, fy - 1, fy].map((y) => ({ fy: y, amount: map.get(y) ?? 0 }));
  const max = Math.max(0, ...years.map((y) => y.amount));
  const step = niceStep(max / 3);
  const top = step * 3;
  const allZero = years.every((y) => y.amount === 0);
  const hasInProgress = years.some((y) => y.fy === IN_PROGRESS_FY);

  return (
    <section aria-labelledby="chart-title" className="glass-strong p-6 max-sm:p-5">
      <h3 id="chart-title" className="text-callout font-semibold text-ink">
        {CHART.title}
      </h3>
      <p className="text-caption text-ink-2">
        {fyLabel(fy - 4)}–{fyLabel(fy)} · select a bar to switch years
      </p>

      {allZero ? (
        <p className="flex h-[200px] items-center justify-center text-body text-ink-2 sm:h-[240px]">
          No obligations in the last 5 fiscal years
        </p>
      ) : (
        <div className="mt-6 flex gap-3" aria-hidden={false}>
          {/* Y axis */}
          <div className="relative h-[200px] w-11 shrink-0 sm:h-[240px]" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="absolute right-0 whitespace-nowrap text-caption text-ink-2 tabular-nums"
                style={{ bottom: `${(i / 3) * 100}%`, transform: "translateY(50%)" }}
              >
                {moneyAxis(step * i)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-[200px] sm:h-[240px]">
              {[1, 2, 3].map((i) => (
                <div key={i} aria-hidden="true" className="absolute inset-x-0 h-px bg-gridline" style={{ bottom: `${(i / 3) * 100}%` }} />
              ))}
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-divider" />
              <div className="absolute inset-0 grid grid-cols-5">
                {years.map((y, i) => {
                  const selected = y.fy === fy;
                  const pct = top > 0 ? (Math.max(0, y.amount) / top) * 100 : 0;
                  const pickable = !selected && (FY_OPTIONS as readonly number[]).includes(y.fy);
                  const tag = y.fy === IN_PROGRESS_FY ? ` ${CHART.stillReporting}.` : "";
                  const showTip = hover === y.fy;
                  return (
                    <button
                      key={y.fy}
                      type="button"
                      aria-pressed={selected}
                      data-fy={y.fy}
                      aria-label={`${selected ? `${money(y.amount)}, ` : ""}${fyLabel(y.fy)}, ${moneySpoken(y.amount)} committed.${tag}${pickable ? " Show this year." : ""}`}
                      onClick={() => pickable && onPickYear(y.fy)}
                      onMouseEnter={() => setHover(y.fy)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(y.fy)}
                      onBlur={() => setHover(null)}
                      className={`group relative flex h-full items-end justify-center rounded-[8px] outline-offset-0 ${
                        pickable ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <span
                        className="relative block w-[40%] min-w-4"
                        style={{ height: `${pct}%` }}
                      >
                        <span
                          className={`absolute inset-0 rounded-t-[8px] transition-colors duration-200 ${reduced ? "" : "bar-grow"} ${
                            selected ? "bg-bar-selected" : "bg-bar group-hover:bg-bar-hover"
                          } ${y.fy === IN_PROGRESS_FY ? "opacity-70" : ""}`}
                          style={{ animationDelay: `${i * 40}ms` }}
                        />
                        {selected && !showTip && (
                          <span className="absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 whitespace-nowrap text-caption font-semibold text-ink tabular-nums">
                            {money(y.amount)}
                          </span>
                        )}
                        {showTip && (
                          <span
                            role="presentation"
                            className={`glass-raised animate-fade-in absolute bottom-[calc(100%+6px)] z-20 whitespace-nowrap rounded-sm px-3 py-2 text-left text-caption text-ink ${
                              i === 0 ? "left-0" : i === 4 ? "right-0" : "left-1/2 -translate-x-1/2"
                            }`}
                          >
                            <span className="font-semibold">
                              {fyLabel(y.fy)}: {money(y.amount)} committed
                            </span>
                            <span className="block tabular-nums text-ink-2">{moneyFull(y.amount)}</span>
                            {tag && <span className="block text-ink-2">{CHART.stillReporting}</span>}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 grid grid-cols-5" aria-hidden="true">
              {years.map((y) => (
                <span
                  key={y.fy}
                  className={`text-center text-caption tabular-nums ${y.fy === fy ? "font-semibold text-ink" : "text-ink-2"}`}
                >
                  FY{String(y.fy).slice(2)}
                  {y.fy === IN_PROGRESS_FY ? "*" : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {hasInProgress && !allZero && (
        <p className="mt-3 text-caption text-ink-2">* {fyLabel(IN_PROGRESS_FY)}: {CHART.stillReporting}</p>
      )}

      <table className="sr-only">
        <caption>{CHART.title}</caption>
        <thead>
          <tr>
            <th scope="col">Fiscal year</th>
            <th scope="col">Amount committed</th>
          </tr>
        </thead>
        <tbody>
          {years.map((y) => (
            <tr key={y.fy}>
              <th scope="row">
                {fyLabel(y.fy)}
                {y.fy === IN_PROGRESS_FY ? ` (${CHART.stillReporting})` : ""}
              </th>
              <td>{moneyFull(y.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
