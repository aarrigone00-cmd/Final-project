import type { CSSProperties } from "react";
import type { TeamAgent } from "./types";

/**
 * One accent per agent, drawn only from Lumen's token variables (some as token mixes, because
 * the token set has fewer distinct hues than there are agents). Used for non-text marks only
 * (avatar fill, bubble edge), so the text itself always stays `ink` / `ink-2` for contrast.
 */
const ACCENTS: Record<string, string> = {
  orchestrator: "var(--accent)",
  "federal-contracts-expert": "var(--blob-4)",
  "frontend-developer": "var(--blob-1)",
  "ui-designer": "var(--blob-2)",
  "netlify-expert": "var(--blob-3)",
  "usaspending-api-specialist": "var(--success)",
  architect: "var(--bar)",
  "qa-verifier": "color-mix(in srgb, var(--blob-4) 55%, var(--blob-2))",
  "ux-journey-expert": "color-mix(in srgb, var(--blob-1) 50%, var(--success))",
  "meta-agent": "var(--ink-2)",
};
const FALLBACK = ["var(--blob-1)", "var(--blob-2)", "var(--blob-3)", "var(--blob-4)", "var(--bar)"];

export function accentFor(key: string | undefined): string {
  if (!key) return "var(--ink-2)";
  if (ACCENTS[key]) return ACCENTS[key];
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FALLBACK[h % FALLBACK.length];
}

/** CSS custom property so Tailwind arbitrary classes can use `var(--agent)`. */
export const agentVars = (key: string | undefined) => ({ "--agent": accentFor(key) }) as CSSProperties;

export const LEAD_KEY = "orchestrator";

/** Atlas first, then the specialists in the server's order. */
export function orderAgents(agents: TeamAgent[]): { lead: TeamAgent | undefined; specialists: TeamAgent[] } {
  const lead = agents.find((a) => a.key === LEAD_KEY);
  return { lead, specialists: agents.filter((a) => a.key !== LEAD_KEY) };
}

/** UiEvents name agents by persona ("Grant"); find the agent record for it. */
export function byPersona(agents: TeamAgent[], persona: string): TeamAgent | undefined {
  const p = persona.trim().toLowerCase();
  return agents.find((a) => a.persona.toLowerCase() === p || a.key === p);
}

export const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function relativeDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return timeLabel(iso);
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
