---
name: orchestrating-agent-team
description: Plans work, writes delegation briefs, tracks status and checks results for the federal-spending app's agent team. Use when coordinating the specialist agents, splitting a user request into tasks, or reporting progress to the user.
---

# Orchestrating the agent team

## Routing table

| The work is about... | Send to |
|---|---|
| Creating/improving agents or skills | `meta-agent` (Sage) |
| Structure, stack, scope, data flow | `architect` (Archer) |
| What questions to answer; meaning of spending terms and numbers | `federal-contracts-expert` (Grant) |
| Which API endpoint, filters, fields | `usaspending-api-specialist` (Quinn) |
| Hosting, functions, redirects, deploys | `netlify-expert` (Nova) |
| Visual design, glass style, component picks | `ui-designer` (Lumen) |
| Journey, flows, micro-interactions, UX copy | `ux-journey-expert` (Juno) |
| Writing frontend code | `frontend-developer` (Felix) |
| Testing and verification | `qa-verifier` (Vera) |

## Standard build order
1. Grant + Quinn (parallel): what to show, how to fetch it
2. Archer: structure and scope
3. Juno, then Lumen: journey and interactions, then look
4. Nova: hosting and API proxy function
5. Felix: build
6. Vera: verify
7. Sage: review the round and improve the team

Skip steps a request doesn't need. A question for one expert goes straight to that expert.

## Delegation brief template
Every delegation uses this shape:

```
Goal: <one sentence>
Context: <what the user asked; relevant files and earlier results>
Inputs: <files or outputs from other agents to read>
Constraints: <scope limits, Netlify-only, no production deploy, etc.>
Deliverable: <exact files or answer expected>
Done when: <checkable criteria>
```

## Status board
Keep `agents/orchestrator/knowledge/status.md` current during multi-step work:

```
# Status — <date>
## Goal
## Done
## In progress (agent — task)
## Blocked (why — what's needed)
## Next
```

## Checking results
Before reporting, compare each result to its "Done when" line. If it falls
short, send it back once with specific feedback; if it still falls short,
tell the user what's missing.

## Reporting to the user
- Lead with the outcome in one or two sentences.
- Name which teammate did what.
- List anything blocked or needing the user's decision.
- No jargon without a short explanation.
