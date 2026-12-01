# Usability test — Federal Spending POC (v1)

Owner: Juno (UX). Run on the Netlify deploy preview (not production).
Participants: 3–5 people matching the personas in `docs/design/journey.md` (at least one non-expert, like Priya). One run with keyboard only, one with a screen reader if possible, one on a phone.

**Script intro (read aloud):** "This is a draft tool for looking up federal contract spending. Please think aloud. We're testing the tool, not you; there are no wrong answers."
Observer records: time, path taken, hesitations, wrong clicks, words they used for things.

## Task 1 — Biggest agency contract (Priya)
"Find the largest contract the Department of Veterans Affairs awarded in fiscal year 2024, and open its official record."
- **Success:** Selects VA via Agency search, changes FY to 2024, opens the #1 table row's award ID on usaspending.gov.
- **Time target:** ≤ 90 seconds.
- **Observe:** Do they notice the FY select before or after searching? Do they understand "Obligated"? Are they surprised by the new tab, and do they come back?

## Task 2 — Who wins in my industry (Dana)
"You sell computer systems design services (NAICS 541512). Which company won the most contract money in that industry in FY2025, and how much?"
- **Success:** Switches to Industry (NAICS), finds 541512 by code or by typing "computer systems", reads #1 from the top-10 list and states the amount (rounded is fine).
- **Time target:** ≤ 90 seconds.
- **Observe:** Do they find the Industry option? Do they type the code or words? Is the short-form number ($1.2B) clear, and do they find the exact value?

## Task 3 — Competitor check + share (Marcus)
"Look up Booz Allen Hamilton. Which agency gave them the most contract money in FY2025, and when does their largest listed award end? Then send this view to a colleague."
- **Success:** Uses Company search, picks the correct entity, names #1 agency from top-10, reads end date from the table, uses "Copy link to this search". Bonus: paste link in a new tab shows the same view.
- **Time target:** ≤ 2 minutes.
- **Observe:** Confusion between similar company names in suggestions; whether they notice the toast; whether they'd expect export (CSV) — note for v2.

## Task 4 — Recover from trouble (any persona)
Setup: facilitator throttles/blocks the network (DevTools offline) before the search.
"Look up NASA spending for FY2023."
- **Success:** Understands the error message without help, restores network when prompted, presses **Try again**, gets results without retyping.
- **Time target:** ≤ 60 seconds after network is restored.
- **Observe:** Do they blame themselves? Do they try retyping instead of Try again? Is the message plain enough?

## Accessibility checks during sessions
- Keyboard-only run of Task 1: arrows/Enter/Escape in autocomplete work; focus lands on the results heading; visible focus ring throughout.
- Screen reader: hears suggestion count, "Loading…", and "Results loaded: …" announcements; award links say "opens in new tab".
- OS "reduce motion" on: no count-up, shimmer or bar growth; nothing feels broken.

## Overall success criteria
- ≥ 3 of 4 tasks completed unaided by each participant.
- No participant needs the facilitator to explain "Obligated", "NAICS" or "fiscal year" (tooltips do the job).
- After the session, participant rates "I trust these numbers" ≥ 4/5 and can say where the data comes from.
