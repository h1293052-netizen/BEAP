# KodaFlow design system

Mode: **Operate**. Staff at desks in Koda's Vietnam and Malaysia factories scan tables and act on the
few rows that need them. Precision and restraint; character lives in details, not decoration.

## World

A factory floor plan, not a SaaS template: ink on cool grey paper, cobalt for the hand that acts,
amber floor-tape for what needs attention. One bold device only: the hazard stripe on rows that are
short of material. No gradients as decoration, no drop shadows on cards, no emoji, no all-caps labels.

## Tokens (`src/styles/tokens.css`)

| Token | Value | Use |
|---|---|---|
| `--ink` | #1B2333 | Body text, headings, active chip fill |
| `--ink-2` | #4A5466 | Secondary text (≥ 4.5:1 on all surfaces incl. selected row) |
| `--line` | #DDE1E8 | Borders, dividers |
| `--surface` | #F3F4F6 | App background |
| `--card` | #FFFFFF | Tables, panels, sidebar |
| `--hover` | #F7F8FA | Row hover |
| `--primary` | #2446C8 | Primary buttons, links, focus ring, selection edge — actions and selection only |
| `--primary-soft` | #EEF1FC | Selected row / active nav background |
| `--amber` | #9A4A06 | Attention text (gap numbers, "Short") — ≥ 4.5:1 on card, hover and primary-soft |
| `--amber-tape` | #F5C431 | Hazard stripe only |
| `--amber-soft` | #FDF4DC | Attention callout background |
| `--red` | #B42318 | Late / blocked / destructive |
| `--red-soft` | #FDECEA | Late callout background |
| `--green` | #157038 | Ready / done |
| `--neutral-status` | #4A5466 | Incoming / waiting (not cobalt) |

Radius scale: `--r-sm` 4px (chips' inner, inputs), `--r-md` 6px (buttons, tables, panels). Only these
two plus 999px for count badges. Spacing scale 4/8/12/16/24/32.

## Type

- Fira Sans 400/500/600, self-hosted via `@fontsource/fira-sans`. Fira Code 500 via
  `@fontsource/fira-code`, **only** for record codes (SO-, MAT-, CI-, PO-, MR-) — never for labels.
- Scale: 12 (meta, min), 13 (table secondary, headers), 14 (body, table), 16 (panel title),
  20 (page title), 24 (KPI value). Line-height 1.45 body, 1.2 headings. `font-variant-numeric:
  tabular-nums` on all numbers; numeric columns right-aligned.
- Sentence case everywhere. Units always shown: "Gap (panels)", "62 panels".

## Layout

```
┌ sidebar 232 ┬ main (fluid) ─────────────────────────┬ panel 420 ┐
│ brand       │ title · data-as-of · Export · bell     │ title  ×  │
│ nav (8)     │ status strip (filters)                 │ tabs      │
│             │ search · chips · N of M · clear        │ content   │
│ user        │ table (sortable, roving focus)         │ actions   │
└─────────────┴────────────────────────────────────────┴───────────┘
```

- ≥ 1200 px: three columns, panel docked when a row is selected.
- 768–1199 px: panel overlays the table from the right (with scrim, focus trapped, Esc closes).
- < 768 px: sidebar becomes a top bar with menu button; tables render as stacked row cards; panel is
  full-screen. No horizontal page scroll at 390 px; wide tables scroll inside their own container.

## Components (`src/ui`)

- **Button**: primary (cobalt fill), secondary (white, line border), danger (red text), ghost. Height
  36 (44 on coarse pointers). Label says the outcome ("Approve shipment", not "Submit").
- **IconButton**: always has `aria-label`; 36×36 min.
- **StatusStrip**: 3–5 tiles; each is a toggle button that filters the table; active tile has a
  cobalt bottom edge; attention values in `--amber`, late in `--red`.
- **FilterBar**: real `<input type="search">`, chips as `role="radio"` group, "N of M" count,
  "Clear filters" when any filter is on.
- **DataTable**: real `<table>`; sortable headers are buttons with `aria-sort`; rows focusable with
  roving tabindex (↑/↓ move, Enter opens panel, Esc closes); selected row `aria-selected`, cobalt left
  edge + `--primary-soft`; short rows get the hazard stripe (5px, `--amber-tape`/`--ink`, 45°) as the
  left edge (selected + short shows stripe and tint). Empty state says what to do next.
- **DetailPanel**: `<aside aria-labelledby>`; header (title, one-line context, close IconButton),
  `role="tablist"` tabs, body, sticky action row. History only in its own tab.
- **StatusLabel**: dot + word; Ready (green), Short (amber), Late (red), Incoming <date> (neutral),
  Missing BOM (red). Meaning never by colour alone.
- **Callout**: attention (amber-soft) or late (red-soft); headline states the fact, body the reason,
  then the alternatives as buttons.
- **CountBadge**: one style (ink-on-amber-soft pill), one meaning: items waiting for you.
- **Drawer** (notifications): right side, focus-trapped, Esc closes.
- Focus ring: 2px `--primary` outline, 2px offset, on every interactive element (`:focus-visible`).

## Motion

150–200 ms ease-out for panel slide and tab underline only; none on load. Respect
`prefers-reduced-motion` (no slide, instant).

## Copy

Plain verbs, sentence case, no filler. Errors say what happened and how to fix it. Empty states invite
the next action. Dates "20 Nov 2026" in tables when the year differs from today, else "20 Nov"; times
in SGT with zone shown in tooltips.
