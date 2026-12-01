---
name: mapping-customer-journeys
description: Creates personas, customer journey maps, screen flows, information architecture, micro-interaction specs (using 21st.dev and React Bits patterns), UX copy and usability test scripts. Use when deciding how the app should feel and flow for users, or specifying interactions and feedback.
---

# Mapping customer journeys

## Starting personas (refine with the user's knowledge files)
1. **Dana, small-business contractor** — wants to see which agencies buy what she sells and who wins those contracts.
2. **Marcus, business-development researcher** — tracks competitors' awards and contract end dates.
3. **Priya, journalist / citizen** — wants to follow the money in her area or for one agency.

## Journey map template (`docs/design/journey.md`)
For each stage — **Arrive → Search → Refine → Read results → Open an award → Share/export**:
```
Stage:
User goal:
What they see/do:
Feelings / pain points:
Opportunity (incl. micro-interaction):
Success signal:
```

## Micro-interaction spec (`docs/design/interactions.md`)
Each interaction: **Trigger → Feedback → Duration/easing → Reduced-motion fallback → Source**.

Default set for this app:
| Moment | Interaction | Suggested source |
|---|---|---|
| Typing a search | Autocomplete list fades/slides in under 150ms; keyboard selectable | 21st.dev search/combobox |
| Applying a filter | Filter becomes a removable chip with a subtle pop | 21st.dev chips/badges |
| Waiting for data | Glass skeleton rows with soft shimmer | custom / 21st.dev skeleton |
| Totals appear | Numbers count up once (≤ 800ms) | React Bits count-up |
| Hover/press on rows and buttons | Slight lift + highlight; press scale 0.98 | Tailwind transitions |
| No results | Friendly message + suggested searches | custom |
| Error | Plain-language message + retry button | custom |
| Copy/share link | Toast "Link copied" | 21st.dev toast |

Rules: every animation gives feedback or guides attention; 150–300ms for UI feedback; ease-out entering, ease-in leaving; nothing loops forever except loading states; all disabled under `prefers-reduced-motion`.

## Customer-experience checklist
- First screen explains what the app does in one sentence and offers 3 example searches.
- Data source and "last updated" visible (trust).
- Every jargon term has a tooltip (labels agreed with Grant).
- Full keyboard path; loading and results announced to screen readers (`aria-live`).

## Usability test script (`docs/design/usability-test.md`)
3–5 tasks, e.g. "Find the largest Department of Veterans Affairs contract last fiscal year." For each: success criteria, time target, what to observe.
