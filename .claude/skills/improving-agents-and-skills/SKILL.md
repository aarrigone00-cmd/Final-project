---
name: improving-agents-and-skills
description: Creates and improves Claude Code subagents and Agent Skills for this project, following Anthropic's formats and best practices. Use when adding a new agent or skill, fixing an agent that failed or overlapped another, or reviewing a round of team work.
---

# Improving agents and skills

## File formats

**Subagent** — `.claude/agents/<name>.md`
```markdown
---
name: <kebab-case>
description: <Persona name>, <role>. Use to/for <when to delegate>.
tools: Read, Write, Edit, Glob, Grep     # omit Agent so only the orchestrator delegates
model: inherit
color: <red|blue|green|yellow|purple|orange|pink|cyan>
skills:
  - <skill-name>
---
# You are <Persona> — <Role>
## Personality
## Mission
## Before you start   (always: read agents/<name>/knowledge/)
## Boundaries
## Report back
```

**Skill** — `.claude/skills/<skill-name>/SKILL.md`
- `name`: max 64 chars, lowercase letters, numbers, hyphens; no "anthropic" or "claude". Prefer gerund form (`designing-glass-ui`).
- `description`: max 1,024 chars, third person, says what it does **and** when to use it.
- Body under 500 lines. Put long material in reference files linked directly from SKILL.md (one level deep).
- Only include what Claude doesn't already know. Give one default approach, not a menu.

**Knowledge folder** — `agents/<name>/knowledge/` holds user-supplied material. Keep its README; never delete the user's files.

## When a new agent is added
1. Create the agent file and its skill.
2. Create `agents/<name>/knowledge/README.md`.
3. Add it to the orchestrator's `tools: Agent(...)` list and its team table.
4. Add it to the routing table in `orchestrating-agent-team`.
5. Add it to `docs/agent-roles.md` and `agents/README.md`.

## Review process (after a round of work)
1. Collect: what was asked, what each agent produced, what went wrong.
2. Classify each problem: unclear description (wrong routing), missing knowledge, unclear instructions, overlap between agents, or missing agent.
3. Make the smallest edit that fixes it.
4. Log it in `agents/meta-agent/knowledge/changelog.md`: date, file, change, reason.

## Test scenarios
For any new or changed skill, write three example requests and the expected
behavior in `agents/meta-agent/knowledge/evals/<skill-name>.md`.
