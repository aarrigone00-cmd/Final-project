import { useEffect, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { C1, C3, C4, FIGURES } from "../lib/copy";
import { count, money, moneyFull, moneySpoken } from "../lib/format";
import type { Summary } from "../lib/types";
import { InfoTip } from "./InfoTip";

/** CountUp: rAF from 0 to value once per mount (Juno §8: 700ms ease-out). Animated text is aria-hidden. */
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 700);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(t < 1 ? value * eased : value);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return <span aria-hidden="true">{format(shown)}</span>;
}

interface CardProps {
  label: string;
  tip: string;
  value: number | null;
  format: (n: number) => string;
  full: string;
  spoken: string;
  index: number;
  negative?: boolean;
}

function FigureCard({ label, tip, value, format, full, spoken, index, negative }: CardProps) {
  return (
    <article
      className="glass animate-fade-in flex flex-col gap-2 p-6 max-sm:flex-row max-sm:items-baseline max-sm:justify-between max-sm:gap-3 max-sm:p-5"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <h3 className="inline-flex items-start gap-1 text-caption font-medium uppercase tracking-[0.04em] text-ink-2">
        <span>{label}</span>
        <InfoTip term={label} text={tip} align={index === 2 ? "end" : "start"} className="-mt-0.5" />
      </h3>
      <p
        data-figure
        title={value === null ? undefined : full}
        className={`inline-flex shrink-0 items-center gap-1.5 text-title font-semibold tabular-nums sm:text-display ${
          value === null ? "text-ink-2" : "text-ink"
        }`}
      >
        {value === null ? (
          "—"
        ) : (
          <>
            <CountUp value={value} format={format} />
            <span className="sr-only">{spoken}</span>
          </>
        )}
        {negative && <InfoTip term="negative amounts" text={C4} align="end" />}
      </p>
    </article>
  );
}

export function SummaryCards({ summary, fy, dod }: { summary: Summary; fy: number; dod: boolean }) {
  const hasCount = summary.awardCount > 0;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:gap-6">
        <FigureCard
          index={0}
          label={FIGURES.total.label(fy)}
          tip={FIGURES.total.tip}
          value={summary.totalObligated}
          format={money}
          full={moneyFull(summary.totalObligated)}
          spoken={`${moneySpoken(summary.totalObligated)} (${moneyFull(summary.totalObligated)})`}
          negative={summary.totalObligated < 0}
        />
        <FigureCard
          index={1}
          label={FIGURES.count.label(fy)}
          tip={FIGURES.count.tip}
          value={summary.awardCount}
          format={(n) => count(Math.round(n))}
          full={count(summary.awardCount)}
          spoken={count(summary.awardCount)}
        />
        <FigureCard
          index={2}
          label={FIGURES.average.label(fy)}
          tip={FIGURES.average.tip}
          value={hasCount ? summary.averageAward : null}
          format={money}
          full={moneyFull(summary.averageAward)}
          spoken={`${moneySpoken(summary.averageAward)} (${moneyFull(summary.averageAward)})`}
          negative={hasCount && summary.averageAward < 0}
        />
      </div>
      <p className="text-caption text-ink-2">
        {C1}
        {dod ? ` ${C3}` : ""}
      </p>
    </div>
  );
}
