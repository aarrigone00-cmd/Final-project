import { C4, C5, TABLE } from "../lib/copy";
import { date, money, moneyFull } from "../lib/format";
import type { Award } from "../lib/types";
import { ExternalIcon, SearchXIcon } from "./Icons";
import { InfoTip } from "./InfoTip";

const awardUrl = (a: Award) => `https://www.usaspending.gov/award/${encodeURIComponent(a.internalId)}`;

function AwardLink({ a }: { a: Award }) {
  return (
    <a
      href={awardUrl(a)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded-[4px] font-mono text-caption text-accent-text hover:underline"
    >
      {a.id}
      <ExternalIcon className="size-3.5 shrink-0" />
      <span className="sr-only"> (opens in new tab)</span>
    </a>
  );
}

function Amount({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {n < 0 && <InfoTip term="negative amounts" text={C4} side="bottom" align="end" />}
      <span>{moneyFull(n)}</span>
    </span>
  );
}

/** Top-25 awards: table on ≥640px, stacked cards on mobile (Grant §2, Juno §11, Lumen §9). */
export function AwardsTable({ awards, fy }: { awards: Award[]; fy: number }) {
  const title = TABLE.title(fy);
  const c = TABLE.cols;
  const th = "px-4 py-3 text-left border-b border-divider whitespace-nowrap";
  const head = (col: { label: string; tip: string }, align: "start" | "end" = "start") => (
    <span className={`inline-flex items-center gap-1 ${align === "end" ? "justify-end" : ""}`}>
      {col.label}
      <InfoTip term={col.label} text={col.tip} side="bottom" align={align} />
    </span>
  );

  return (
    <section aria-labelledby="awards-title" className="glass-strong overflow-hidden p-0">
      <div className="px-6 pb-4 pt-6 max-sm:px-5">
        <h3 id="awards-title" className="text-callout font-semibold text-ink">
          {title}
        </h3>
      </div>

      {awards.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <SearchXIcon className="size-8 text-ink-2" />
          <p className="text-body text-ink-2">No contracts found for this selection.</p>
        </div>
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="fade-edge-right hidden overflow-x-auto sm:block lg:[mask-image:none]">
            <table className="w-full min-w-[880px] text-body">
              <caption className="sr-only">{title}</caption>
              <thead className="text-caption font-semibold uppercase tracking-[0.04em] text-ink-2">
                <tr>
                  <th scope="col" className={`${th} pl-6 text-right`}>
                    #
                  </th>
                  <th scope="col" className={`${th} sticky left-0 z-10 bg-surface-strong`}>
                    {head(c.id)}
                  </th>
                  <th scope="col" className={th}>
                    {head(c.recipient)}
                  </th>
                  <th scope="col" className={th}>
                    {head(c.agency)}
                  </th>
                  <th scope="col" className={th}>
                    {head(c.start)}
                  </th>
                  <th scope="col" className={th}>
                    {head(c.end)}
                  </th>
                  <th scope="col" className={`${th} pr-6 text-right`}>
                    {head(c.amount, "end")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {awards.map((a, i) => (
                  <tr
                    key={`${a.internalId}-${i}`}
                    className="border-b border-divider transition-colors duration-150 last:border-0 even:bg-row-zebra hover:bg-row-hover"
                  >
                    <td data-num className="py-3 pl-6 pr-2 text-right align-top text-caption text-ink-2">
                      {i + 1}
                    </td>
                    <td className="sticky left-0 bg-surface-strong px-4 py-3 align-top">
                      <AwardLink a={a} />
                    </td>
                    <td className="max-w-[18rem] truncate px-4 py-3 align-top font-medium text-ink" title={a.recipient}>
                      {a.recipient}
                    </td>
                    <td className="max-w-[16rem] truncate px-4 py-3 align-top text-ink-2" title={a.agency}>
                      {a.agency}
                    </td>
                    <td data-num className="whitespace-nowrap px-4 py-3 align-top text-ink-2">
                      {date(a.startDate)}
                    </td>
                    <td data-num className="whitespace-nowrap px-4 py-3 align-top text-ink-2">
                      {date(a.endDate)}
                    </td>
                    <td data-num className="whitespace-nowrap py-3 pl-4 pr-6 text-right align-top font-semibold text-ink">
                      <Amount n={a.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ol className="divide-y divide-divider border-t border-divider sm:hidden" aria-label={title}>
            {awards.map((a, i) => (
              <li key={`${a.internalId}-${i}`} className="space-y-1 px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-body font-medium text-ink">
                    <span className="sr-only">{i + 1}. </span>
                    {a.recipient}
                  </span>
                  <span className="shrink-0 text-right font-semibold text-ink tabular-nums" title={moneyFull(a.amount)}>
                    {money(a.amount)}
                    <span className="sr-only"> {c.amount.label}: {moneyFull(a.amount)}</span>
                  </span>
                </div>
                <p className="text-caption text-ink-2">{a.agency}</p>
                <p className="text-caption text-ink-2 tabular-nums">
                  {date(a.startDate)} – {date(a.endDate)}
                </p>
                <AwardLink a={a} />
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="border-t border-divider px-6 py-4 text-caption text-ink-2 max-sm:px-5">
        <span className="sm:hidden">Amounts are "{c.amount.label}". </span>
        {C5}
      </p>
    </section>
  );
}
