// /api/team/* - the Team page backend (docs/decisions/003-team-page.md). Owner: Nova.
// Thin entry point: routing and logic live in _lib/team-handler.ts.
// Secrets come from Netlify environment variables only: ANTHROPIC_API_KEY, GITHUB_TOKEN,
// TEAM_PASSWORD (required), TEAM_BUDGET_USD and GITHUB_REPO (optional).
import { anthropicTeamApi } from "./_lib/team-anthropic.ts";
import { handleTeamRequest } from "./_lib/team-handler.ts";
import { teamStore } from "./_lib/team-store.ts";

export default (req: Request) =>
  handleTeamRequest(req, {
    env: process.env,
    store: teamStore,
    api: anthropicTeamApi,
    fetch: (url, init) => fetch(url, init),
  });

export const config = {
  path: ["/api/team", "/api/team/*"],
};
