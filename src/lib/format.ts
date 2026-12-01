const compactUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});
const axisUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const fullUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "$1.23B", "$340M", "-$2.5M" — for cards, chart and lists. */
export const money = (n: number) => compactUsd.format(n);
/** "$2B", "$1.5B" — chart axis. */
export const moneyAxis = (n: number) => axisUsd.format(n);
/** "$1,234,567,890" — tables, tooltips, screen-reader text. */
export const moneyFull = (n: number) => fullUsd.format(n);
/** "4,512" */
export const count = (n: number) => integer.format(n);

/** Spoken form for screen readers: "$1.23 billion". */
export function moneySpoken(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "minus " : "";
  const units: [number, string][] = [
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
    [1e3, "thousand"],
  ];
  for (const [v, word] of units) {
    if (abs >= v) return `${sign}$${(abs / v).toFixed(2).replace(/\.?0+$/, "")} ${word}`;
  }
  return `${sign}${fullUsd.format(abs)}`;
}

/** "FY2025" */
export const fyLabel = (fy: number) => `FY${fy}`;
/** "Oct 2024 – Sep 2025" */
export const fyRange = (fy: number) => `Oct ${fy - 1} – Sep ${fy}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Parse "2025-03-12", "2025-03-12T…", or "11/28/2026" without timezone drift. */
function parseDate(s: string | null | undefined): { y: number; m: number; d: number } | null {
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return { y: +m[3], m: +m[1], d: +m[2] };
  return null;
}

/** "Mar 12, 2025"; "—" when missing. */
export function date(s: string | null | undefined): string {
  const p = parseDate(s);
  if (!p || p.m < 1 || p.m > 12) return "—";
  return `${MONTHS[p.m - 1]} ${p.d}, ${p.y}`;
}
