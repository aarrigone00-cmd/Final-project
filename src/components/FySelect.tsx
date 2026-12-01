import { FY_FIELD } from "../lib/copy";
import { fyLabel, fyRange } from "../lib/format";
import { FY_OPTIONS, IN_PROGRESS_FY } from "../lib/urlState";
import { ChevronDown } from "./Icons";
import { InfoTip } from "./InfoTip";

/** Native select for best keyboard/screen-reader/mobile support (Juno §5, Lumen §3c). */
export function FySelect({ value, onChange }: { value: number; onChange: (fy: number) => void }) {
  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-auto">
      <span className="inline-flex items-center gap-1 text-caption font-medium text-ink-2">
        <label htmlFor="fy-select">{FY_FIELD.label}</label>
        <InfoTip term={FY_FIELD.label} text={FY_FIELD.tip} align="end" />
      </span>
      <div className="relative">
        <select
          id="fy-select"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-10 w-full min-w-[9rem] cursor-pointer appearance-none rounded-sm border border-edge-strong bg-surface-raised pl-3 pr-9 text-body font-medium text-ink tabular-nums transition-[box-shadow,border-color] duration-[var(--duration-fast)] hover:border-ink-2/30 focus:border-ring focus:outline-none focus:ring-4 focus:ring-ring/20 disabled:opacity-50 sm:w-auto"
        >
          {[...FY_OPTIONS].reverse().map((fy) => (
            <option key={fy} value={fy}>
              {fyLabel(fy)} ({fy === IN_PROGRESS_FY ? FY_FIELD.inProgressSuffix : fyRange(fy)})
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
      </div>
    </div>
  );
}
