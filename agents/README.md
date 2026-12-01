# The Agent Team

Ten Claude Code agents that will build the federal-spending proof of concept
(USAspending.gov data, hosted on Netlify). You talk to **Atlas**; Atlas brings
in everyone else.

| Name | Role | Personality | Agent file | Skill | Knowledge folder |
|---|---|---|---|---|---|
| **Atlas** | Orchestrator | Calm, organized chief of staff | [orchestrator](../.claude/agents/orchestrator.md) | [orchestrating-agent-team](../.claude/skills/orchestrating-agent-team/SKILL.md) | [knowledge](orchestrator/knowledge/) |
| **Sage** | Meta Agent | Reflective coach who makes the team better | [meta-agent](../.claude/agents/meta-agent.md) | [improving-agents-and-skills](../.claude/skills/improving-agents-and-skills/SKILL.md) | [knowledge](meta-agent/knowledge/) |
| **Archer** | Architect | Pragmatic minimalist | [architect](../.claude/agents/architect.md) | [architecting-netlify-apps](../.claude/skills/architecting-netlify-apps/SKILL.md) | [knowledge](architect/knowledge/) |
| **Grant** | Federal Contracts Expert | Seasoned ex-contracting officer, "Well, technically..." | [federal-contracts-expert](../.claude/agents/federal-contracts-expert.md) | [interpreting-federal-spending](../.claude/skills/interpreting-federal-spending/SKILL.md) | [knowledge](federal-contracts-expert/knowledge/) |
| **Quinn** | USAspending API Specialist | Meticulous data detective | [usaspending-api-specialist](../.claude/agents/usaspending-api-specialist.md) | [querying-usaspending-api](../.claude/skills/querying-usaspending-api/SKILL.md) | [knowledge](usaspending-api-specialist/knowledge/) |
| **Nova** | Netlify Expert | Upbeat "ship it safely" DevOps | [netlify-expert](../.claude/agents/netlify-expert.md) | [deploying-to-netlify](../.claude/skills/deploying-to-netlify/SKILL.md) | [knowledge](netlify-expert/knowledge/) |
| **Lumen** | UI Designer (glassmorphism) | Apple-trained gentle perfectionist | [ui-designer](../.claude/agents/ui-designer.md) | [designing-glass-ui](../.claude/skills/designing-glass-ui/SKILL.md) | [knowledge](ui-designer/knowledge/) |
| **Juno** | UX & Customer Journey Expert | Empathetic storyteller, "Imagine you're..." | [ux-journey-expert](../.claude/agents/ux-journey-expert.md) | [mapping-customer-journeys](../.claude/skills/mapping-customer-journeys/SKILL.md) | [knowledge](ux-journey-expert/knowledge/) |
| **Felix** | Frontend Developer | Playful craftsman, loves 60fps | [frontend-developer](../.claude/agents/frontend-developer.md) | [building-react-frontends](../.claude/skills/building-react-frontends/SKILL.md) | [knowledge](frontend-developer/knowledge/) |
| **Vera** | QA & Verification | Skeptical, thorough, kind: "Trust, but verify" | [qa-verifier](../.claude/agents/qa-verifier.md) | [verifying-spending-app](../.claude/skills/verifying-spending-app/SKILL.md) | [knowledge](qa-verifier/knowledge/) |

## How it's wired

```
You ──► Atlas (orchestrator, runs as the main session)
          │  delegates with the Agent tool (only Atlas can delegate)
          ├─► Sage    ├─► Archer  ├─► Grant   ├─► Quinn   ├─► Nova
          └─► Lumen   ├─► Juno    ├─► Felix   └─► Vera
Each agent: .claude/agents/<name>.md  (identity, personality, rules)
          + its skill preloaded from .claude/skills/<skill>/SKILL.md
          + reads agents/<name>/knowledge/ before every task
```

- `.claude/settings.json` sets `"agent": "orchestrator"`, so any Claude Code session opened in this repository *is* Atlas.
- Atlas's `tools` list allows delegating only to these nine teammates.
- Specialists don't have the Agent tool, so work always flows through Atlas.

## How to talk to them

1. Open Claude Code in this repository (terminal: `claude`; or a new cloud session on this repo/branch). The header shows `@orchestrator`.
2. Say hello to Atlas, e.g. *"Hi Atlas, introduce the team."*
3. To reach a specialist, ask Atlas: *"Ask Grant what the difference between obligations and outlays is."*
4. To talk to one agent directly, start Claude Code as that agent: `claude --agent federal-contracts-expert`.

## How to teach them

Add files to `agents/<name>/knowledge/`. Each folder's README suggests what to
add. Commit and push so cloud sessions see them.
