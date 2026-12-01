// Federal fiscal year N runs from Oct 1 of year N-1 to Sep 30 of year N.
import { MIN_FY } from "./validation.ts";

export interface TimePeriod {
  start_date: string;
  end_date: string;
}

export function fyRange(fy: number): TimePeriod {
  return { start_date: `${fy - 1}-10-01`, end_date: `${fy}-09-30` };
}

/** Range covering `fromFy` through `toFy` inclusive. */
export function fySpan(fromFy: number, toFy: number): TimePeriod {
  return { start_date: fyRange(fromFy).start_date, end_date: fyRange(toFy).end_date };
}

/** The selected FY and the 4 before it, never earlier than FY2008 (USAspending search limit). */
export function chartYears(fy: number): number[] {
  const first = Math.max(MIN_FY, fy - 4);
  const years: number[] = [];
  for (let y = first; y <= fy; y++) years.push(y);
  return years;
}
