---
name: designing-glass-ui
description: Defines an Apple-style glassmorphic design system (tokens, color, typography, spacing, translucent surfaces, depth) and selects and adapts components from 21st.dev and React Bits. Use when designing screens, choosing UI components, or writing visual specs for the federal-spending app.
---

# Designing glass UI

## Glass surface recipe (Tailwind)

```html
<div class="rounded-3xl border border-white/20 bg-white/10 shadow-xl shadow-black/10
            backdrop-blur-xl backdrop-saturate-150
            dark:bg-black/20 dark:border-white/10">
```
- Put glass over a colorful, softly blurred background (gradient blobs or a subtle React Bits background) — glass over a flat color looks like plain gray.
- Add a 1px top highlight (`before:` gradient white/40 → transparent) for Apple-like edges.
- Use at most 2–3 glass layers deep.

## Design tokens (write to `docs/design/tokens.md`, implement as CSS variables)
- Radii: 12 / 20 / 28px
- Blur: 12 / 20 / 32px
- Glass fill: white 8–16% (light), black 16–28% (dark)
- Type: SF Pro / Inter fallback; sizes 13 / 15 / 17 / 22 / 34; numbers use `tabular-nums`
- Spacing: 4px grid

## Readability (non-negotiable)
- Text contrast ≥ 4.5:1 (WCAG AA) measured against the *worst* part of the background behind it.
- Tables and long numbers sit on a more opaque surface (fill 60–80%).
- `@media (prefers-reduced-transparency: reduce)` → solid surfaces.
- `@media (prefers-reduced-motion: reduce)` → no animated backgrounds.

## Component sources
- **21st.dev** — community React + Tailwind (shadcn-style) components, templates and themes. Use for structural pieces: navbars, search inputs, cards, tables, dialogs. Install with the one-line command on each component's page.
- **React Bits (reactbits.dev)** — free animated React components: text effects, animations, backgrounds. Available in JS/TS and CSS/Tailwind variants; install via the shadcn or jsrepo CLI command on the component's page, or copy the source. Choose the **TS + Tailwind** variant.
- Prefer one hero animation and one background effect per screen; everything else is subtle.

## Spec format for Felix (`docs/design/<screen>.md`)
```
Screen: <name>
Layout: <sections top to bottom; desktop and mobile>
Components: <name — source (21st.dev URL / React Bits name / custom) — tokens used>
States: default, hover, focus, loading, empty, error
Notes: <readability or performance trade-offs>
```

## Performance
`backdrop-filter` is expensive: avoid it on large scrolling lists and on more than a few elements at once. Test on a mid-range phone.
