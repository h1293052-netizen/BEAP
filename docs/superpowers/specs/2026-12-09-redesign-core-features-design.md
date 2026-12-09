# KodaFlow redesign: core features, new UI

Date: 2026-12-09 · Supersedes §6 (feature-parity table) and the "losing prototype features" anti-goal of
`2026-12-08-koda-platform-design.md`. Everything else in that spec (stack, auth, roles, workspaces,
data rules, Phase 2+ AI work) still holds.

## Why

The owner looked at the Phase 1 build and said it is the same as the Figma prototype, that they do
not like its UX/UI, and that they only want the core features. Koda staff will judge the product on
hours saved; fewer screens, fewer clicks and a calmer, faster-to-scan interface serve that directly.

## Goals

- About 9 screens instead of ~25 views, with every cut feature either folded into a kept screen or
  explicitly dropped (table below).
- One app-shell pattern everywhere: sidebar → filter bar → status strip → table → detail panel.
- A new visual world (DESIGN.md) that is calm, precise and specific to a furniture factory, and that
  passes the Impeccable critique findings recorded on 2026-12-09 (all ~18 fixed).
- Keyboard-operable, responsive from 390 px to 1440 px+, WCAG AA contrast, English and Vietnamese.

## Non-goals

- No change to the database schema, RPCs, auth, roles or the Phase 2 plan (real 6B with Claude).
- No new business features beyond what the folding requires.
- Screens stay on the in-memory demo store for now (as in Phase 1); live data arrives in Phase 2+.

## Anti-goals

- Shipping something that still looks like the prototype, or like a generic SaaS kit.
- Silently losing a feature: every cut item is listed here.
- A shortage panel that recommends something impossible (e.g. an order-by date already in the past).

## Approaches considered

1. **Restyle the prototype screens in place**: cheapest, but keeps ~25 views and the prototype's IA,
   which is exactly what the owner rejected.
2. **Rebuild the screens on a new shell + small UI kit, reusing the demo store's data and actions**
   (chosen): new IA and look, keeps the working data, auth, roles, i18n and tests' backbone.
3. Rebuild on live Supabase data at the same time: right eventually, but doubles the scope and the
   owner asked for the look and the scope cut now.

## Information architecture (approved 2026-12-09)

Sidebar: Dashboard · Shipments (▸ Approvals) · Cross-check · Stock · Requirements · Purchases ·
Import · Settings. Bell (notifications drawer) and user menu in the top bar.

| Former view | New home |
|---|---|
| Documents, Upload, Extraction | Shipments: list + "Upload documents" flow + document detail panel with extracted fields |
| Cross-check queue + detail | Cross-check: issue table + issue detail panel (resolve / accept / ask supplier) |
| Approvals list + detail | Approvals (under Shipments): queue + approval detail panel |
| Stock | Stock: table + material panel with tabs Overview · Movements · History |
| Usage (production usage) | Stock panel → Movements tab (issued, returned, used) |
| Wastage (recording) | "Wasted qty" field when issuing; shown in Movements |
| Wastage review versions | **Dropped** |
| Requisitions list + detail | "Request materials" from an order panel; warehouse sees open requests via an "Open requests" filter on Stock and a request panel there |
| Requirements list + detail | Requirements: table + order panel (Materials · Movements · History) |
| Shortages | "Short only" filter + dashboard count |
| Priorities | Editable Priority column on Requirements |
| Readiness | Status column on Requirements (Ready / Short / Incoming <date> / Missing BOM) |
| Purchases list + detail | Purchases: table + suggestion panel (approve / adjust qty) |
| Report | **Dropped as a page**; "Export" (CSV) button on Dashboard and each table |
| Audit log | No page; "History" section/tab in each detail panel (data still recorded) |
| Notifications page | Bell → drawer |
| Data import, Settings | Kept, restyled |

Old URLs redirect to their new home (e.g. `/planning/shortages` → `/planning/requirements?filter=short`).
Roles keep the same access rules per feature (shipping roles: 6B screens; planning roles + warehouse:
6C screens; admin: everything).

## Visual world

Defined in `DESIGN.md` at the repo root (tokens, type, components, states). Summary: cool grey-white
surfaces, ink text, cobalt only for actions and selection, amber only for "needs attention" (the
hazard-stripe row edge + the signed gap number), green for ready, red for blocked/late. Fira Sans for
text, Fira Code only for codes (SO-, MAT-, CI- numbers); fonts self-hosted (no Google Fonts call).

## Critique fixes that bind the build (from the 2026-12-09 Impeccable critique)

- Order-by dates are computed against "today"; when the need date can no longer be met the panel says
  so ("Can't make 20 Nov, earliest 26 Nov") and offers alternatives instead of an impossible action.
- Short rows show days left to order (or "late by N days"); late orders get a stronger red treatment.
- Units in every quantity header/value (pcs, panels, m).
- Shared stock shows allocation ("100 on hand, 100 reserved by SO-26041").
- Action names say their outcome ("Review purchase suggestion", "Request transfer from warehouse").
- "Stock counted <time>" near every on-hand figure; page-level "data as of" stamp.
- Tables: sortable headers with aria-sort, "N of M" count, clear-filters, KPI tiles act as filters.
- Tooltips / inline help for Priority, waste %, Missing BOM.
- History lives only in the History tab.
- Real buttons/inputs/tabs, roving focus in tables (↑/↓, Enter opens, Esc closes panel), visible
  focus ring, aria labels on icon buttons, aria-current on nav.
- Below 1200 px the detail panel becomes an overlay; below 768 px the sidebar collapses to a menu
  button and tables become stacked rows. No horizontal page scroll at 390 px.
- Contrast ≥ 4.5:1 for all text including on selected rows; min text 12 px; controls ≥ 36 px tall
  (44 px on touch widths).
- One badge style, one meaning (count of items waiting for you).

## Left to the builder

Component internals, exact copy beyond the rules above, Vietnamese strings (machine-assisted, then
reviewed), how demo-store state is reshaped to feed the new screens.
