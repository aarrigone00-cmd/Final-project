// Team page: environment checks and password-cookie auth (docs/decisions/003-team-page.md).
// Pure functions - the router passes in process.env and request headers.
import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_NAME = "team_auth";
const AUTH_CONTEXT = "contract-lens-team-v1";
const COOKIE_MAX_AGE = 2_592_000; // 30 days
export const DEFAULT_REPO = "aarrigone00-cmd/Final-project";
export const DEFAULT_BUDGET_USD = 10;

export interface TeamEnv {
  anthropicKey: string;
  githubToken: string;
  password: string;
  budgetUsd: number;
  repo: string;
}

export interface EnvCheck {
  configured: { anthropic: boolean; github: boolean; password: boolean };
  missing: string[];
  env: TeamEnv | null;
}

/** Reads the team secrets. Never returns or logs values in error paths - only variable names. */
export function checkEnv(source: Record<string, string | undefined>): EnvCheck {
  const val = (name: string) => (source[name] ?? "").trim();
  const configured = {
    anthropic: val("ANTHROPIC_API_KEY") !== "",
    github: val("GITHUB_TOKEN") !== "",
    password: val("TEAM_PASSWORD") !== "",
  };
  const missing: string[] = [];
  if (!configured.anthropic) missing.push("ANTHROPIC_API_KEY");
  if (!configured.github) missing.push("GITHUB_TOKEN");
  if (!configured.password) missing.push("TEAM_PASSWORD");

  const budget = Number(val("TEAM_BUDGET_USD"));
  const repo = val("GITHUB_REPO");
  const env: TeamEnv | null = missing.length
    ? null
    : {
        anthropicKey: val("ANTHROPIC_API_KEY"),
        githubToken: val("GITHUB_TOKEN"),
        password: val("TEAM_PASSWORD"),
        budgetUsd: Number.isFinite(budget) && budget > 0 ? budget : DEFAULT_BUDGET_USD,
        repo: /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) ? repo : DEFAULT_REPO,
      };
  return { configured, missing, env };
}

export function missingEnvMessage(missing: string[]): string {
  const names = missing.join(", ");
  return `The Team page is not set up yet: the site owner needs to add ${names} in Netlify (Site configuration > Environment variables), then redeploy.`;
}

/** HMAC-SHA256(TEAM_PASSWORD, "contract-lens-team-v1") as hex - the cookie value. */
export function authToken(password: string): string {
  return createHmac("sha256", password).update(AUTH_CONTEXT).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  // Lengths differ only for malformed input; the token length itself is public (64 hex chars).
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** Constant-time password check: compares the HMACs, so input length never leaks timing. */
export function passwordMatches(input: unknown, password: string): boolean {
  if (typeof input !== "string" || input.length === 0 || input.length > 1024) return false;
  return safeEqualHex(authToken(input), authToken(password));
}

export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function isAuthed(cookieHeader: string | null, password: string): boolean {
  const value = readCookie(cookieHeader, COOKIE_NAME);
  if (!value || !/^[0-9a-f]{64}$/.test(value)) return false;
  return safeEqualHex(value, authToken(password));
}

export function loginCookie(password: string): string {
  return `${COOKIE_NAME}=${authToken(password)}; HttpOnly; Secure; SameSite=Strict; Path=/api/team; Max-Age=${COOKIE_MAX_AGE}`;
}

export function logoutCookie(): string {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/api/team; Max-Age=0`;
}
