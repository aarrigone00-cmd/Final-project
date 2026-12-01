# Project: Federal Spending Proof of Concept

A simple web app on USAspending.gov data, hosted only on Netlify, built by an
agent team. The app is **not built yet**; the agents exist and are ready.

- Team overview and how to talk to it: `agents/README.md`
- Role definitions: `docs/agent-roles.md`
- Agents: `.claude/agents/` · Skills: `.claude/skills/` · Per-agent knowledge: `agents/<name>/knowledge/`
- Specs go in `docs/design/`, decisions in `docs/decisions/`, QA reports in `docs/qa/`.

## Rules for every agent
- Netlify is the only hosting platform; USAspending.gov is the data source.
- No production deploys, pushes to `main`, or deletions without the user's approval.
- Explain things in plain language; the user is a federal contracts expert, not necessarily a developer.
