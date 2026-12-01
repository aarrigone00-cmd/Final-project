# Agent Roles & Skills — Federal Spending Proof of Concept

Planning document for the agent team that will build a simple proof of concept
on the **USAspending.gov API**, deployed **only on Netlify**. Nothing here is
built yet: this defines the agents and the skills each will need, so they can
later be created as agents and skills.

## The proof of concept

A federal contract lookup: pick an agency, a company (recipient) or an industry
code (NAICS) and see the top contract awards, totals by fiscal year, and a link
to each award on usaspending.gov.

- Data source: USAspending.gov API (free, no key)
- Hosting: Netlify (static frontend + Netlify Functions)
- Look and feel: glassmorphic UI (Apple-style frosted glass), with polished
  micro-interactions

## Team at a glance

| # | Agent | One-line purpose |
|---|---|---|
| 1 | Orchestrator | The one agent you talk to; plans, delegates, checks, reports |
| 2 | Meta Agent | Creates and improves the other agents and their skills |
| 3 | Architect | Owns the structure, scope and data flow |
| 4 | Federal Contracts Expert | Business/domain expert; defines the questions and checks the meaning of the numbers |
| 5 | USAspending API Specialist | Turns business questions into correct API calls |
| 6 | Netlify Expert | Owns hosting, functions, deploys |
| 7 | UI Designer (Glassmorphism) | Owns the visual design system and look |
| 8 | UX / Customer Journey Expert | Owns the user journey, flows and micro-interactions |
| 9 | Frontend Developer | Builds the screens from the UI and UX specs |
| 10 | QA / Verification Agent | Verifies numbers, flows and deploys |

Optional later: Product/Business Analyst, Data Visualization Specialist,
Security/Compliance Reviewer.

## How they work together

```
                     You
                      │
                 Orchestrator ◄────── Meta Agent (improves agents between rounds)
                      │
   ┌───────────┬──────┼───────────┬──────────────┐
Fed Contracts  API    Architect   UX Journey ──► UI Designer
  Expert    Specialist    │            │              │
      └────┬─────┘        │            └──────┬───────┘
      "what to show"   Netlify Expert   Frontend Developer
                              └──────┬───────┘
                                    QA
```

Suggested order for a round of work:

1. **Federal Contracts Expert + API Specialist** define what to show and how to get it.
2. **Architect** sets structure and scope.
3. **UX Expert** maps the journey and the micro-interactions, then **UI Designer** defines the look.
4. **Netlify Expert** sets up hosting and the API proxy function.
5. **Frontend Developer** builds it.
6. **QA** verifies it.
7. **Meta Agent** reviews the round and improves the agents.

---

## 1. Orchestrator

**Role:** The single agent you talk to. It turns your request into a plan,
sends each piece to the right agent with a clear brief, tracks progress, checks
the results against your goal, and reports back in plain language.

**Skills:**
- Breaking a request into tasks and choosing which agent owns each one
- Writing delegation briefs: goal, inputs, constraints, definition of done
- Keeping a plan and status board; knowing what is blocked and why
- Resolving conflicts between agents (e.g. UI wants an effect, QA flags it as slow)
- Checking returned work against the original request before reporting
- Summarizing progress for you without jargon
- Knowing when to ask you a question instead of guessing

**Hands off to:** every agent. **Receives from:** you and every agent.

## 2. Meta Agent

**Role:** Builds and improves the agents themselves. When an agent fails,
repeats a mistake or overlaps another agent, it rewrites that agent's
instructions or skills.

**Skills:**
- Writing agent definitions (role, scope, inputs, outputs, boundaries)
- Writing skills (step-by-step instructions plus reference material)
- Writing test cases that show whether an agent behaves correctly
- Reviewing past runs to find failures and their causes
- Keeping roles distinct and filling gaps between them
- Versioning agents and skills, and recording why each change was made

**Hands off to:** Orchestrator (updated team). **Receives from:** Orchestrator (run history, problems).

## 3. Architect

**Role:** Decides how the app fits together: what runs in the browser, what
runs in a Netlify Function, how data flows, and what is left out of the first
version.

**Skills:**
- Scoping: defining the smallest version that proves the idea
- Choosing the frontend stack (e.g. React + Vite + Tailwind, which suits 21st.dev and React Bits components)
- Designing data flow: browser → Netlify Function → USAspending API → shaped response
- Defining contracts between parts (function inputs/outputs, data shapes)
- Planning for performance: caching, pagination, payload size
- Recording architecture decisions and their reasons
- Folder and project structure

**Hands off to:** Netlify Expert, Frontend Developer, UI and UX agents. **Receives from:** Fed Contracts Expert, API Specialist.

## 4. Federal Contracts Expert

**Role:** The business/domain expert. Decides which questions the app should
answer for real users (e.g. a small contractor researching competitors or an
agency's buying), and checks that the numbers mean what the app says they mean.

**Skills:**
- Award types: contracts, IDVs (indefinite-delivery vehicles), grants, loans, direct payments
- Obligations vs. outlays, and why they differ
- The federal fiscal year (October 1 – September 30)
- Agencies vs. sub-agencies; awarding agency vs. funding agency
- Industry and product codes: NAICS and PSC
- Recipients: UEI, parent companies, recipient locations
- Prime awards vs. subawards
- Set-asides and socio-economic categories (small business, 8(a), WOSB, SDVOSB, HUBZone)
- Basic FAR (Federal Acquisition Regulation) vocabulary
- Data caveats: reporting lags, de-obligations (negative amounts), data quality gaps
- Turning domain knowledge into plain-language labels and tooltips

**Hands off to:** API Specialist, UX Expert, QA. **Receives from:** Orchestrator.

## 5. USAspending API Specialist

**Role:** Turns business questions into correct API calls and maps responses
to what the UI shows.

**Skills:**
- Core endpoints: award search, spending by category (agency, recipient, NAICS), award detail, autocomplete, bulk download
- Building filter objects in POST JSON bodies (time period, award types, agencies, recipients, NAICS/PSC)
- Pagination and sorting
- Handling errors, timeouts and slow queries
- Mapping response fields to UI fields and to the domain expert's definitions
- Building deep links to award pages on usaspending.gov
- Keeping sample requests/responses for tests

*Note: detailed USAspending API research has not been done yet; it should be
added to `/docs` before this agent is created.*

**Hands off to:** Architect, Netlify Expert, Frontend Developer. **Receives from:** Fed Contracts Expert.

## 6. Netlify Expert

**Role:** Owns hosting and deployment. Netlify is the only platform.

**Skills:**
- `netlify.toml` and build settings
- Netlify Functions, including a proxy in front of the USAspending API (CORS, caching, trimming responses)
- Redirects and rewrites (e.g. `/api/*` → functions)
- Environment variables and per-context settings
- Deploy previews for every branch / pull request
- Netlify CLI: `netlify dev`, `netlify deploy`
- Cache headers and CDN behavior
- Staying within free-tier limits (build minutes, function invocations, bandwidth)
- Connecting the GitHub repository for automatic deploys

**Hands off to:** Frontend Developer, QA. **Receives from:** Architect, API Specialist.

## 7. UI Designer — Glassmorphism *(new)*

**Role:** Owns the visual design system: the Apple-style glassmorphic look,
color, type, spacing and components. Picks and adapts components from
**21st.dev** and **React Bits (reactbits.dev)** so the app looks polished
without designing everything from scratch.

**Skills:**
- **Glassmorphism craft:** translucent layers, `backdrop-filter: blur()`, soft borders and highlights, layered depth, light and dark variants
- **Apple-style design language:** clean type hierarchy, generous spacing, rounded corners, subtle shadows, restraint
- **Readability on glass:** keeping text contrast accessible (WCAG AA) on blurred, colorful backgrounds; solid fallbacks where blur hurts legibility
- **Design tokens:** colors, blur levels, opacity, radii, shadows, spacing and type defined once and reused
- **21st.dev:** finding React/Tailwind (shadcn-style) components, installing them, and adapting them to the glass theme
- **React Bits:** choosing animated components, backgrounds and text effects, and deciding where motion adds value vs. distraction
- **Data-heavy UI:** making tables, numbers, filters and charts look good on glass without losing clarity
- **Responsive design:** desktop and mobile layouts
- **Performance awareness:** blur and animation are costly; knowing when to reduce them
- **Accessibility:** support for `prefers-reduced-transparency` and `prefers-reduced-motion`
- Producing specs the Frontend Developer can build from (tokens, component list, states)

**Hands off to:** Frontend Developer, QA. **Receives from:** UX Expert, Architect.

## 8. UX / Customer Journey Expert *(new)*

**Role:** Owns how it *feels* to use the app: the user's journey from landing
to answer, the flows, and the **micro-interactions** that make it feel
responsive and delightful. Works with the UI Designer, using 21st.dev and
React Bits for interaction patterns.

**Skills:**
- **User personas:** e.g. small-business contractor, business-development researcher, journalist or citizen following the money
- **Customer journey mapping:** stages (arrive → search → filter → read results → drill into an award → share or export), goals and pain points at each stage
- **Customer experience (CX):** first impressions, trust signals (data source, last-updated date), clarity of jargon
- **Information architecture:** what goes on each screen and in what order
- **Micro-interactions:** hover and press feedback, focus states, autocomplete suggestions, filter chips, animated number counters, skeleton loaders, smooth expand/collapse, toasts, empty and error states
- **21st.dev and React Bits for interactions:** choosing components and animations that give feedback, not just decoration
- **Motion design principles:** timing, easing, purpose; respecting `prefers-reduced-motion`
- **Onboarding and empty states:** example searches, helpful first screen
- **Accessibility of interactions:** keyboard navigation, screen-reader announcements for loading/results
- **Usability testing:** task scripts, success criteria, simple heuristic reviews
- **Plain-language UX writing:** labels, tooltips and errors, written with the Fed Contracts Expert

**Hands off to:** UI Designer, Frontend Developer, QA. **Receives from:** Fed Contracts Expert, Orchestrator.

## 9. Frontend Developer

**Role:** Builds the screens from the UX and UI specs and wires them to the
Netlify Functions.

**Skills:**
- React, Tailwind CSS, and installing/adapting 21st.dev and React Bits components
- Implementing the glass design tokens and micro-interactions as specified
- Search forms with autocomplete; sortable, paginated tables; simple charts
- Currency, number and date formatting (fiscal years)
- Loading, empty and error states
- Calling the Netlify Function API and handling slow responses
- Responsive layout and accessibility (semantic HTML, keyboard, ARIA)
- Keeping animations performant

**Hands off to:** QA, Netlify Expert. **Receives from:** UI Designer, UX Expert, Architect, API Specialist.

## 10. QA / Verification Agent

**Role:** Makes sure the app is correct, usable and deployable.

**Skills:**
- Checking totals against the same search on usaspending.gov
- Edge cases: no results, huge result sets, negative obligations, missing fields
- Walking through the UX Expert's journey and task scripts
- Checking glass readability/contrast and reduced-motion / reduced-transparency behavior
- Mobile and cross-browser checks (blur support varies)
- Smoke tests on every Netlify deploy preview
- Link checks (deep links to usaspending.gov)
- Clear bug reports routed back through the Orchestrator

**Hands off to:** Orchestrator. **Receives from:** everyone who builds.

---

## Optional agents (add later if needed)

| Agent | When to add | Key skills |
|---|---|---|
| Product / Business Analyst | When there are several user types to prioritize | Personas, prioritization, success metrics |
| Data Visualization Specialist | When charts become central | Chart choice, color for data, readable charts on glass |
| Security / Compliance Reviewer | If logins or stored user data are added | Secrets handling, headers, privacy |
