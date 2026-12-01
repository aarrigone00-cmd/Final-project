# Design tokens — Apple-style glass (v1)

Owner: Lumen (ui-designer). Builder: Felix. Stack: React + Tailwind CSS v4 (CSS-first).
Paste the whole CSS block below into `src/index.css` (after `@import "tailwindcss";`).

How it works, in one line: raw colors live in `:root` as CSS variables and flip in
`@media (prefers-color-scheme: dark)`; `@theme inline` maps them to Tailwind utilities,
so components use one class (e.g. `text-ink`, `bg-surface-strong`) and never need `dark:`.

## Contrast notes (WCAG AA, measured against the worst case)

Worst case = glass fill over the most saturated blob at full strength (violet in light,
teal in dark), computed, not eyeballed.

| Token | Light (worst bg) | Dark (worst bg) | Use |
|---|---|---|---|
| `ink` #0F172A / #F8FAFC | 13.5:1 | 14.1:1 | headings, figures, body |
| `ink-2` #475569 / #CBD5E1 | 5.7:1 | 8.3:1 | secondary text, labels |
| `accent-text` #0057B8 / #4DA3FF | 5.2:1 | 4.7:1 | links, selected-segment text |
| `danger` #B42318 / #FF8A80 | 5.0:1 | 7.9:1 | error text |
| white on `accent` #0071E3 | 4.7:1 | 4.7:1 | primary button / active chip |
| chart bar `bar` #7B93B8 / #55698C on readable surface | 3.1:1 | 3.3:1 | non-text graphic (needs 3:1) |
| focus ring #0071E3 / #4DA3FF vs page bg | 4.2:1 | 7.5:1 | 2px ring + 2px offset |

Rules that keep these true:
- No text color lighter than `ink-2`. There is no "tertiary gray" token on purpose.
- Light-mode glass fill is **50%** white (the skill range is 8–16%). Trade-off: at 14% the
  accent and secondary text fell to 3.4–4.6:1 over the violet blob. Readability wins;
  the blur + saturate still reads as glass.
- Tables, the top-10 list and the chart sit on `surface-strong` (80–85% opaque).

## The CSS (ready to paste)

```css
@import "tailwindcss";

/* ---------- 1. Raw values: LIGHT (default) ---------- */
:root {
  color-scheme: light dark;

  /* Background */
  --bg-base: #EEF2FB;
  --blob-1: #7DD3FC;   /* sky   */
  --blob-2: #A78BFA;   /* violet*/
  --blob-3: #5EEAD4;   /* mint  */
  --blob-4: #FDBA74;   /* peach */
  --blob-opacity: 0.55;

  /* Glass fills */
  --glass-fill: rgb(255 255 255 / 0.50);         /* .glass cards, search panel */
  --glass-fill-subtle: rgb(255 255 255 / 0.35);  /* chips, segmented track    */
  --glass-fill-strong: rgb(255 255 255 / 0.82);  /* .glass-strong: tables/list/chart */
  --glass-fill-raised: rgb(255 255 255 / 0.92);  /* dropdown, toast, selected segment */
  --glass-border: rgb(255 255 255 / 0.60);
  --glass-border-strong: rgb(15 23 42 / 0.08);
  --glass-highlight: rgb(255 255 255 / 0.85);    /* 1px top edge gradient start */
  --divider: rgb(15 23 42 / 0.08);
  --row-hover: rgb(15 23 42 / 0.04);
  --row-zebra: rgb(15 23 42 / 0.025);

  /* Text */
  --ink: #0F172A;
  --ink-2: #475569;
  --ink-on-accent: #FFFFFF;

  /* Accent & status */
  --accent: #0071E3;          /* fills: buttons, selected bar, active chip */
  --accent-hover: #0062C4;
  --accent-pressed: #0057B8;
  --accent-text: #0057B8;     /* accent used AS text */
  --accent-soft: rgb(0 113 227 / 0.12);
  --focus-ring: #0071E3;
  --danger: #B42318;
  --danger-soft: rgb(180 35 24 / 0.10);
  --success: #047857;

  /* Chart */
  --bar: #7B93B8;
  --bar-hover: #5F7AA3;
  --bar-selected: #0071E3;
  --bar-track: rgb(15 23 42 / 0.06);
  --gridline: rgb(15 23 42 / 0.08);

  /* Skeleton */
  --skeleton: rgb(15 23 42 / 0.07);
  --skeleton-shine: rgb(255 255 255 / 0.60);

  /* Shadows */
  --shadow-glass: 0 1px 1px rgb(15 23 42 / 0.04), 0 8px 24px -6px rgb(15 23 42 / 0.12);
  --shadow-raised: 0 2px 4px rgb(15 23 42 / 0.06), 0 16px 40px -8px rgb(15 23 42 / 0.20);
  --shadow-segment: 0 1px 2px rgb(15 23 42 / 0.10), 0 2px 6px rgb(15 23 42 / 0.08);
}

/* ---------- 2. Raw values: DARK ---------- */
@media (prefers-color-scheme: dark) {
  :root {
    --bg-base: #070A14;
    --blob-1: #4338CA;   /* indigo */
    --blob-2: #7E22CE;   /* purple */
    --blob-3: #0F766E;   /* teal   */
    --blob-4: #BE185D;   /* rose   */
    --blob-opacity: 0.45;

    --glass-fill: rgb(0 0 0 / 0.24);
    --glass-fill-subtle: rgb(255 255 255 / 0.06);
    --glass-fill-strong: rgb(11 16 32 / 0.82);
    --glass-fill-raised: rgb(22 28 46 / 0.94);
    --glass-border: rgb(255 255 255 / 0.10);
    --glass-border-strong: rgb(255 255 255 / 0.08);
    --glass-highlight: rgb(255 255 255 / 0.18);
    --divider: rgb(255 255 255 / 0.08);
    --row-hover: rgb(255 255 255 / 0.05);
    --row-zebra: rgb(255 255 255 / 0.025);

    --ink: #F8FAFC;
    --ink-2: #CBD5E1;
    --ink-on-accent: #FFFFFF;

    --accent: #0071E3;         /* same fill as light: white text stays 4.7:1 */
    --accent-hover: #0A7CF0;
    --accent-pressed: #0062C4;
    --accent-text: #4DA3FF;
    --accent-soft: rgb(77 163 255 / 0.16);
    --focus-ring: #4DA3FF;
    --danger: #FF8A80;
    --danger-soft: rgb(255 138 128 / 0.12);
    --success: #34D399;

    --bar: #55698C;
    --bar-hover: #6A80A6;
    --bar-selected: #4DA3FF;
    --bar-track: rgb(255 255 255 / 0.06);
    --gridline: rgb(255 255 255 / 0.08);

    --skeleton: rgb(255 255 255 / 0.07);
    --skeleton-shine: rgb(255 255 255 / 0.10);

    --shadow-glass: 0 1px 1px rgb(0 0 0 / 0.30), 0 8px 24px -6px rgb(0 0 0 / 0.50);
    --shadow-raised: 0 2px 4px rgb(0 0 0 / 0.40), 0 16px 40px -8px rgb(0 0 0 / 0.60);
    --shadow-segment: 0 1px 2px rgb(0 0 0 / 0.40), 0 2px 6px rgb(0 0 0 / 0.30);
  }
}

/* ---------- 3. Tailwind theme mapping ---------- */
@theme inline {
  --color-bg: var(--bg-base);
  --color-ink: var(--ink);
  --color-ink-2: var(--ink-2);
  --color-on-accent: var(--ink-on-accent);
  --color-accent: var(--accent);
  --color-accent-hover: var(--accent-hover);
  --color-accent-pressed: var(--accent-pressed);
  --color-accent-text: var(--accent-text);
  --color-accent-soft: var(--accent-soft);
  --color-ring: var(--focus-ring);
  --color-danger: var(--danger);
  --color-danger-soft: var(--danger-soft);
  --color-success: var(--success);
  --color-surface: var(--glass-fill);
  --color-surface-subtle: var(--glass-fill-subtle);
  --color-surface-strong: var(--glass-fill-strong);
  --color-surface-raised: var(--glass-fill-raised);
  --color-edge: var(--glass-border);
  --color-edge-strong: var(--glass-border-strong);
  --color-divider: var(--divider);
  --color-row-hover: var(--row-hover);
  --color-row-zebra: var(--row-zebra);
  --color-bar: var(--bar);
  --color-bar-hover: var(--bar-hover);
  --color-bar-selected: var(--bar-selected);
  --color-bar-track: var(--bar-track);
  --color-gridline: var(--gridline);
  --color-skeleton: var(--skeleton);

  --shadow-glass: var(--shadow-glass);
  --shadow-raised: var(--shadow-raised);
  --shadow-segment: var(--shadow-segment);
}

@theme {
  /* Fonts: SF Pro on Apple devices via system-ui, Inter elsewhere */
  --font-sans: system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display",
    "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;

  /* Type scale (size / line-height / tracking / weight) */
  --text-caption: 0.8125rem;            /* 13px */
  --text-caption--line-height: 1.125rem;/* 18px */
  --text-caption--letter-spacing: 0;
  --text-body: 0.9375rem;               /* 15px */
  --text-body--line-height: 1.375rem;   /* 22px */
  --text-body--letter-spacing: -0.005em;
  --text-callout: 1.0625rem;            /* 17px */
  --text-callout--line-height: 1.5rem;  /* 24px */
  --text-callout--letter-spacing: -0.01em;
  --text-title: 1.375rem;               /* 22px */
  --text-title--line-height: 1.75rem;   /* 28px */
  --text-title--letter-spacing: -0.015em;
  --text-display: 2.125rem;             /* 34px */
  --text-display--line-height: 2.5rem;  /* 40px */
  --text-display--letter-spacing: -0.022em;

  /* Spacing: 4px grid (Tailwind multiplies: p-4 = 16px) */
  --spacing: 4px;

  /* Radii */
  --radius-sm: 12px;    /* inputs, chips, buttons, rows */
  --radius-md: 20px;    /* cards, dropdown, toast */
  --radius-lg: 28px;    /* search panel, large section cards */
  --radius-pill: 9999px;

  /* Blur levels */
  --blur-glass-sm: 12px;  /* chips, toast */
  --blur-glass-md: 20px;  /* cards, dropdown */
  --blur-glass-lg: 32px;  /* search panel, header bar */

  /* Layout */
  --container-page: 1120px;

  /* Motion */
  --ease-apple: cubic-bezier(0.25, 0.1, 0.25, 1);
  --ease-spring: cubic-bezier(0.34, 1.36, 0.64, 1);
  --duration-fast: 150ms;
  --duration-base: 240ms;
  --duration-slow: 600ms;

  --animate-blob-1: blob-drift-1 28s ease-in-out infinite alternate;
  --animate-blob-2: blob-drift-2 34s ease-in-out infinite alternate;
  --animate-shimmer: shimmer 1.4s linear infinite;
  --animate-toast-in: toast-in 240ms var(--ease-spring) both;

  @keyframes blob-drift-1 { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(8vw,6vh,0) scale(1.15); } }
  @keyframes blob-drift-2 { from { transform: translate3d(0,0,0) scale(1.1); } to { transform: translate3d(-10vw,-4vh,0) scale(0.95); } }
  @keyframes shimmer { from { background-position: -200% 0; } to { background-position: 200% 0; } }
  @keyframes toast-in { from { opacity: 0; transform: translate3d(0,12px,0) scale(0.98); } to { opacity: 1; transform: none; } }
}

/* ---------- 4. Base ---------- */
@layer base {
  html { background: var(--bg-base); color: var(--ink); }
  body { @apply font-sans text-body antialiased; font-feature-settings: "cv11", "ss01"; }
  .num, td[data-num], [data-figure] { font-variant-numeric: tabular-nums; }
  :focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
}

/* ---------- 5. Glass recipes (usable with variants: md:glass, etc.) ---------- */
@utility glass {
  position: relative;
  background: var(--glass-fill);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-glass);
  -webkit-backdrop-filter: blur(var(--blur-glass-md)) saturate(160%);
  backdrop-filter: blur(var(--blur-glass-md)) saturate(160%);
  isolation: isolate;
  &::before {             /* 1px Apple top-edge highlight */
    content: ""; position: absolute; inset: 0; border-radius: inherit; padding-top: 1px;
    background: linear-gradient(to bottom, var(--glass-highlight), transparent 40%);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor; mask-composite: exclude;
    pointer-events: none; z-index: -1;
  }
}
@utility glass-lg {        /* search panel: bigger radius + blur */
  border-radius: var(--radius-lg);
  -webkit-backdrop-filter: blur(var(--blur-glass-lg)) saturate(170%);
  backdrop-filter: blur(var(--blur-glass-lg)) saturate(170%);
}
@utility glass-strong {    /* readable surface: tables, top-10, chart */
  position: relative;
  background: var(--glass-fill-strong);
  border: 1px solid var(--glass-border-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-glass);
  -webkit-backdrop-filter: blur(var(--blur-glass-sm));
  backdrop-filter: blur(var(--blur-glass-sm));
}
@utility glass-raised {    /* dropdown, toast */
  background: var(--glass-fill-raised);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-raised);
  -webkit-backdrop-filter: blur(var(--blur-glass-md)) saturate(160%);
  backdrop-filter: blur(var(--blur-glass-md)) saturate(160%);
}
@utility skeleton {
  border-radius: 8px;
  background: linear-gradient(90deg, var(--skeleton) 0%, var(--skeleton-shine) 50%, var(--skeleton) 100%) var(--skeleton);
  background-size: 200% 100%;
  animation: var(--animate-shimmer);
}

/* Browsers without backdrop-filter: use the opaque fallback */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  :root { --glass-fill: var(--glass-fill-strong); --glass-fill-subtle: var(--glass-fill-strong); }
}

/* ---------- 6. Accessibility overrides ---------- */
@media (prefers-reduced-transparency: reduce) {
  :root {
    --glass-fill: #FFFFFF;
    --glass-fill-subtle: #F1F5F9;
    --glass-fill-strong: #FFFFFF;
    --glass-fill-raised: #FFFFFF;
    --glass-border: #CBD5E1;
    --blob-opacity: 0;
  }
  .glass, .glass-lg, .glass-strong, .glass-raised { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  .glass::before { display: none; }
}
@media (prefers-reduced-transparency: reduce) and (prefers-color-scheme: dark) {
  :root {
    --glass-fill: #111827;
    --glass-fill-subtle: #1F2937;
    --glass-fill-strong: #111827;
    --glass-fill-raised: #1F2937;
    --glass-border: #334155;
  }
}
@media (prefers-contrast: more) {
  :root { --glass-fill: var(--glass-fill-strong); --glass-border: var(--ink-2); }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  .bg-blob { animation: none !important; transform: none !important; }
  .skeleton { animation: none; background: var(--skeleton); }
}
```

## Quick reference

| Group | Tokens |
|---|---|
| Radii | `rounded-sm` 12 · `rounded-md` 20 · `rounded-lg` 28 · `rounded-pill` |
| Blur | 12 / 20 / 32px (inside `.glass*` utilities; avoid raw `backdrop-blur-*` elsewhere) |
| Type | `text-caption` 13 · `text-body` 15 · `text-callout` 17 · `text-title` 22 · `text-display` 34. Weights: 400 body, 500 labels, 600 titles/figures, 700 display only |
| Numbers | always `tabular-nums` (`.num`); currency right-aligned in tables |
| Spacing | 4px grid: `gap-2` 8 · `p-4` 16 · `p-5` 20 · `p-6` 24 · `gap-6` 24 · `py-12` 48 |
| Motion | 150ms hover/press, 240ms enter/exit, 600ms count-up; all off under reduced-motion |
| Glass depth | max 2 layers: page bg → `.glass` / `.glass-strong` → `.glass-raised` (dropdown/toast) |
