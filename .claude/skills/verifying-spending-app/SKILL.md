---
name: verifying-spending-app
description: Verifies the federal-spending app - checks numbers against usaspending.gov, walks user journeys, tests edge cases, accessibility, glass readability and reduced-motion behavior, and smoke-tests Netlify deploy previews. Use before calling any feature done or after each deploy preview.
---

# Verifying the spending app

## Test run checklist
Copy into the report and tick off:
```
- [ ] Build passes (npm run build)
- [ ] Data accuracy: 3 searches match the same search on usaspending.gov (totals within rounding)
- [ ] Journey: each usability task in docs/design/usability-test.md completes
- [ ] Edge cases: no results / huge result set / negative obligations / missing fields / slow or failed API
- [ ] Accessibility: keyboard-only path, focus visible, contrast ≥ 4.5:1 on glass, screen-reader announcements
- [ ] Reduced motion and reduced transparency respected
- [ ] Mobile width (375px) and desktop
- [ ] Links to usaspending.gov award pages open the right award
- [ ] Deploy preview: home page, one search and one function call succeed
```

## Data accuracy method
1. Run the search in the app; note filters, FY and total.
2. Run the same filters on https://www.usaspending.gov/search.
3. Record both numbers; differences larger than rounding are bugs unless Grant explains them (e.g. reporting lag).

## Browser checks
Use Playwright (pre-installed in cloud sessions) for scripted smoke tests and screenshots of key states.

## Bug report format
```
#N <short title>
Severity: blocker | major | minor
Steps: 1. ... 2. ...
Expected:
Actual:
Evidence: <screenshot path, numbers, console error>
```

Write each run to `docs/qa/<date>-<feature>.md`.
