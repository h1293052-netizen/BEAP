# KodaFlow Redesign (Core Features) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the prototype's ~25 views and look with ~9 core screens on one app-shell pattern and the new DESIGN.md visual world, folding every cut feature into a kept screen.

**Architecture:** A new UI kit (`src/ui`) and app shell implement DESIGN.md. 6B screens (Shipments, Approvals, Cross-check) keep the existing DemoStore state and actions and get new views. 6C screens (Stock, Requirements, Purchases) move onto a new pure domain module (`src/domain/requirements.ts`) fed by a typed multi-order demo dataset and a small reducer store, so shortages, allocation and order-by dates are real calculations rather than hard-coded prototype values.

**Tech Stack:** React 19, TypeScript strict, Vite 7, react-router 8, @tanstack/react-query 5, Supabase JS 2, Tailwind 4 (present, optional), Vitest + RTL, Playwright. New deps: `@fontsource/fira-sans`, `@fontsource/fira-code`, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-09-redesign-core-features-design.md` (with `DESIGN.md` at repo root as its visual half). Background: `docs/superpowers/specs/2026-12-08-koda-platform-design.md` (everything except its §6 parity table), carry-over rulings in `docs/superpowers/plans/2026-12-08-phase-1-carryover.md`.

## Global Constraints

- Visual rules come from `DESIGN.md` verbatim: token names/values, two radii (4px, 6px) + 999px badges, Fira Sans text / Fira Code only for record codes, cobalt only for actions and selection, amber only for attention, hazard stripe only on short rows, no gradients-as-decoration, no card shadows, no emoji, no all-caps, sentence case.
- Fonts self-hosted (`@fontsource/*`); no request to fonts.googleapis.com anywhere (remove the two `@import url(...)` lines).
- Every interactive element is a real `button`/`a`/`input`/`select` or carries the correct ARIA role; `:focus-visible` ring 2px `--primary`, offset 2px; icon-only controls have `aria-label`; nav uses `aria-current="page"`.
- Text contrast ≥ 4.5:1 on every surface it appears on (incl. `--primary-soft` selected rows); min text 12px; control height ≥ 36px (≥ 44px under `@media (pointer: coarse)`).
- Responsive: ≥1200px docked panel; 768–1199px panel overlays with scrim + focus trap; <768px sidebar collapses, tables become stacked rows, panel full-screen; `document.scrollingElement.scrollWidth <= innerWidth` at 390px on every screen.
- `prefers-reduced-motion: reduce` → no transitions.
- All user-visible strings go through `t()` (or existing `useAutoTranslate`) and get a Vietnamese entry in `src/i18n/vi.ts`; units in every quantity header and value.
- "Today" for planning in the demo workspace is `DEMO_TODAY` (18 Nov 2026, `src/features/demo/data.ts`); computations take `today` as a parameter, never `new Date()` inside domain code.
- Role access per feature is unchanged: shipping_staff/shipping_head → Shipments, Approvals, Cross-check; planner/planning_supervisor/warehouse → Stock, Requirements, Purchases (warehouse: Stock and Requirements read + requests only); admin → all; Import admin only; Dashboard/Settings all.
- No schema/RPC changes. Secrets rules unchanged (only `VITE_` vars in browser code).
- Commit trailers on every commit: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_016teT5f3KU1YpAwNYobWQ5f`. Branch `claude/quirky-shannon-yfoqyn`.
- `npm run typecheck`, `npm test`, `npm run build` stay green after every task; e2e updated in Task 12.

## Review Focus

1. **Deadline already passed** (order-by date < today, or lead time can't meet need date): the panel must say "Can't make <date>, earliest <date>" and never show a past order-by as an instruction — tested in Task 4 (`orderByStatus`) and Task 5 (panel copy).
2. **Two orders sharing one material**: stock is allocated by priority, then need date; the lower-priority order's gap includes what the higher one reserved, and both panels show the allocation sentence — tested in Task 4 (`allocate`) and Task 5.
3. **Keyboard-only use of a table + panel** (↑/↓/Enter/Esc, focus returns to the row on close) — tested in Task 2 (DataTable/DetailPanel) and Task 5.
4. **390px phone width**: no page-level horizontal scroll, stacked rows, full-screen panel — tested in Task 3 (shell) and Task 12 (e2e at 390×844 on every screen).
5. **Old bookmarked URLs** (`/planning/shortages`, `/planning/priorities`, `/audit`, `/notifications`, …) land on their new home instead of a 404 — tested in Task 3 (`redirects`).

---

## File structure

```
src/styles/tokens.css            DESIGN.md tokens, font faces, base element styles (replaces app.css at Task 12)
src/styles/kit.css               UI-kit + shell component styles (class prefix `k-`)
src/ui/                          Button, IconButton, StatusLabel, CountBadge, Callout, StatusStrip,
                                 FilterBar, DataTable, DetailPanel, Tabs, Drawer, useMediaQuery
src/app/access.ts                reduced View union, viewPaths, redirects map
src/app/AppShell.tsx             new sidebar/top bar/bell drawer/user menu
src/domain/requirements.ts       pure 6C calculations
src/features/planning/data.ts    typed multi-order demo dataset
src/features/planning/PlanningStore.tsx   reducer + hooks over the dataset
src/features/planning/{Requirements,Stock,Purchases}Screen.tsx (+ panels)
src/features/shipments/{Shipments,Approvals,Crosscheck}Screen.tsx (+ panels, upload flow)
src/features/dashboard/DashboardScreen.tsx
src/lib/csv.ts                   toCsv + download helper for Export
src/features/history/HistoryTab.tsx   audit rows for one object via useAuditLog({ object })
```

---

### Task 1: Design foundations (tokens, fonts, icons)

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/kit.css`
- Modify: `src/main.tsx` (import order: tokens.css, kit.css, then existing app.css until Task 12), `src/styles/app.css` (delete the two Google Fonts `@import` lines only), `package.json`
- Test: `src/styles/tokens.test.ts`

**Interfaces:**
- Produces: CSS custom properties exactly as named in DESIGN.md (`--ink`, `--ink-2`, `--line`, `--surface`, `--card`, `--hover`, `--primary`, `--primary-soft`, `--amber`, `--amber-tape`, `--amber-soft`, `--red`, `--red-soft`, `--green`, `--neutral-status`, `--r-sm`, `--r-md`, spacing `--s-1`…`--s-6` = 4/8/12/16/24/32px); utility class `.code` (Fira Code 500, 12.5px); `.num` (tabular, right-aligned).

- [ ] **Step 1:** `npm i @fontsource/fira-sans @fontsource/fira-code lucide-react`.
- [ ] **Step 2: Write the failing test** `tokens.test.ts`: read `tokens.css` as text (node fs) and assert every token name and hex from DESIGN.md's table is present with that exact value; assert no file under `src/` contains `fonts.googleapis.com`; and compute WCAG contrast (helper in the test) for each text token (`--ink`, `--ink-2`, `--amber`, `--red`, `--green`, `--primary`) against each surface (`--card`, `--hover`, `--surface`, `--primary-soft`, `--amber-soft`, `--red-soft`) asserting ≥ 4.5.
- [ ] **Step 3:** Run `npx vitest run src/styles/tokens.test.ts` → FAIL (file missing).
- [ ] **Step 4:** Write `tokens.css` (tokens on `:root`, `@import "@fontsource/fira-sans/400.css"` etc., body font/size/line-height, `:focus-visible` ring, reduced-motion rule) and an empty-but-present `kit.css`; remove the Google Fonts imports from `app.css`.
- [ ] **Step 5:** Run the test, `npm run typecheck`, `npm test`, `npm run build` → PASS.
- [ ] **Step 6:** Commit `feat(ui): design tokens and self-hosted fonts from DESIGN.md`.

### Task 2: UI kit

**Files:**
- Create: `src/ui/IconButton.tsx`, `StatusLabel.tsx`, `CountBadge.tsx`, `Callout.tsx`, `StatusStrip.tsx`, `FilterBar.tsx`, `DataTable.tsx`, `DetailPanel.tsx`, `Tabs.tsx`, `Drawer.tsx`, `useMediaQuery.ts`, `useFocusTrap.ts`
- Modify: `src/ui/Button.tsx` (variants per DESIGN.md), `src/ui/index.ts`, `src/styles/kit.css`
- Test: `src/ui/kit.test.tsx`

**Interfaces (Produces):**
```ts
type Tone = "ready" | "short" | "late" | "incoming" | "blocked" | "neutral";
StatusLabel({ tone: Tone; children: ReactNode })
CountBadge({ count: number; label: string })            // renders nothing when count === 0; aria-label = `${count} ${label}`
Callout({ tone: "attention" | "late"; title: string; children?: ReactNode; actions?: ReactNode })
IconButton({ label: string; icon: LucideIcon; onClick; ...button props })
StatusStrip({ items: { id: string; label: string; value: number | string; tone?: "attention" | "late" }[];
              active: string | null; onSelect(id: string | null): void })   // tiles are toggle buttons, aria-pressed
FilterBar({ search: string; onSearch(s: string): void; searchLabel: string;
            chips: { id: string; label: string }[]; chip: string; onChip(id: string): void;
            shown: number; total: number; onClear?: () => void })            // chips role="radiogroup"; "N of M" text; Clear only when filtered
Column<T> = { id: string; header: string; cell(row: T): ReactNode; sortValue?(row: T): string | number;
              align?: "start" | "end"; mobileLabel?: string; primary?: boolean }
DataTable<T>({ rows: T[]; columns: Column<T>[]; rowId(row: T): string; selectedId: string | null;
               onOpen(id: string): void; rowFlag?(row: T): "short" | "late" | null;
               caption: string; empty: ReactNode; initialSort?: { id: string; dir: "asc" | "desc" } })
DetailPanel({ open: boolean; title: string; subtitle?: string; onClose(): void;
              tabs?: { id: string; label: string; content: ReactNode }[]; children?: ReactNode; actions?: ReactNode })
Drawer({ open: boolean; title: string; onClose(): void; children: ReactNode })
useMediaQuery(query: string): boolean
```

- [ ] **Step 1: Write failing tests** in `kit.test.tsx`:
  - `DataTable sorts by a header click and sets aria-sort` (click "Need by" → `aria-sort="ascending"`, rows reorder; second click → descending).
  - `DataTable keyboard`: focus first row, `ArrowDown` moves focus to row 2 (roving `tabIndex` 0/−1), `Enter` calls `onOpen(id2)`; selected row has `aria-selected="true"`.
  - `DataTable rowFlag short adds data-flag="short"` and `late` → `data-flag="late"`.
  - `DataTable renders empty node when rows=[]`.
  - `DetailPanel Esc calls onClose`; tabs are `role="tab"` with `aria-selected`, ArrowRight moves between tabs.
  - `FilterBar shows "2 of 5" and a Clear button only when search or chip ≠ first chip`.
  - `StatusStrip tile toggles: click active tile → onSelect(null)`.
  - `CountBadge renders nothing for 0`; `IconButton has accessible name`.
- [ ] **Step 2:** Run `npx vitest run src/ui/kit.test.tsx` → FAIL.
- [ ] **Step 3:** Implement. DataTable: real `<table>` with `<caption class="sr-only">`; header sort buttons; below 768px (`useMediaQuery("(max-width: 767px)")`) render rows as a `<ul>` of stacked cards using `mobileLabel`; wide tables wrap in a `div.k-table-scroll` (`overflow-x:auto`). Hazard stripe via `[data-flag="short"] > :first-child` background `repeating-linear-gradient(-45deg, var(--amber-tape) 0 4px, var(--ink) 4px 8px)` sized 5px; late flag → 3px `--red` edge. DetailPanel: docked ≥1200px, overlay with scrim + `useFocusTrap` 768–1199px, full-screen below; on close return focus to the element focused before opening. Drawer reuses the overlay behaviour.
- [ ] **Step 4:** Run tests, typecheck, full `npm test` → PASS (existing `ui.test.tsx` still passes or is updated for Button variant names).
- [ ] **Step 5:** Commit `feat(ui): app-shell UI kit (table, panel, filters, status)`.

### Task 3: App shell, reduced IA and redirects

**Files:**
- Modify: `src/app/access.ts`, `src/app/AppShell.tsx`, `src/app/routes.tsx`, `src/app/access.test.ts`, `src/app/routes.test.tsx`
- Create: `src/features/notifications/NotificationsDrawer.tsx`

**Interfaces:**
- Produces:
```ts
type View = "dashboard" | "shipments" | "approvals" | "crosscheck" | "stock" | "requirements"
          | "purchases" | "import" | "settings";
viewPaths = { dashboard: "/", shipments: "/shipments", approvals: "/shipments/approvals",
  crosscheck: "/crosscheck", stock: "/planning/stock", requirements: "/planning/requirements",
  purchases: "/planning/purchases", import: "/admin/import", settings: "/settings" }
legacyRedirects: Record<string, string>   // old path pattern → new URL (with ?filter= / ?open= where noted)
```
  Detail selection is a query param `?open=<id>` on each screen (e.g. `/planning/requirements?open=SO-26041`), filter `?filter=<chipId>`.
- `legacyRedirects` must cover: `/shipments/upload`→`/shipments?upload=1`, `/shipments/extraction`→`/shipments`, `/crosscheck/:issueId`→`/crosscheck?open=:issueId`, `/approvals`→`/shipments/approvals`, `/approvals/:orderRef`→`/shipments/approvals?open=:orderRef`, `/notifications`→`/?notifications=1`, `/audit`→`/`, `/planning/requirements/:orderRef`→`/planning/requirements?open=:orderRef`, `/planning/shortages`→`/planning/requirements?filter=short`, `/planning/priorities`→`/planning/requirements`, `/planning/readiness`→`/planning/requirements`, `/planning/report`→`/`, `/planning/usage`→`/planning/stock`, `/planning/wastage`→`/planning/stock`, `/planning/wastage/review`→`/planning/stock`, `/planning/requisitions`→`/planning/stock?filter=requests`, `/planning/requisitions/:id`→`/planning/stock?filter=requests&open=:id`, `/planning/purchases/:materialId`→`/planning/purchases?open=:materialId`.
- Consumes: Task 2 kit; existing `useAuth`, `useUnreadCount`, `useNotifications`, `DemoControls`.

- [ ] **Step 1: Failing tests:** `access.test.ts` — the 9-view role matrix per Global Constraints; `legacyRedirects` table-driven test for every entry above (param substitution). `routes.test.tsx` — rendering `/planning/shortages` as planner lands on Requirements with the "Short only" chip checked; nav shows 8 links with `aria-current="page"` on the active one; bell button `aria-label` includes unread count and opens a dialog titled "Notifications"; `?notifications=1` opens the drawer; at 390px (mock `matchMedia`) the sidebar is hidden behind a "Menu" button.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Keep the existing `RequireAuth`, locked-view and demo controls behaviour. Until Tasks 5–11 land, routes for the 9 views may render the existing page components (temporary mapping) so the app keeps working; old page files not mapped are deleted in Task 12. Sidebar: brand mark (a simple square "K" monogram drawn in SVG, cobalt), items Dashboard, Shipments, Approvals (indented as a child of Shipments, with `aria-label` "Approvals, under Shipments"), Cross-check, Stock, Requirements, Purchases, Import (admin), Settings; CountBadge on Approvals and Cross-check (items waiting for this user). Top bar: page title, "Data as of <time>" slot, actions slot (Export), bell IconButton, user menu (name, role, language switch, Demo controls in demo workspace, Sign out).
- [ ] **Step 4:** Run tests, typecheck, `npm test`, build → PASS.
- [ ] **Step 5:** Commit `feat(app): core-feature navigation, new shell and legacy redirects`.

### Task 4: Planning domain and demo dataset

**Files:**
- Create: `src/domain/requirements.ts`, `src/domain/requirements.test.ts`, `src/features/planning/data.ts`, `src/features/planning/PlanningStore.tsx`, `src/features/planning/PlanningStore.test.tsx`

**Interfaces (Produces):**
```ts
type Material = { id: string; name: string; unit: string; onHand: number; countedAt: string /*ISO*/;
                  countedBy: string; leadTimeDays: number; supplier: string; wasteRate: number /*0.10*/ };
type Order = { id: string; customer: string; product: string; qty: number; unit: string;
               needBy: string /*ISO date*/; priority: number; bom: { materialId: string; perUnit: number }[] | null };
type Incoming = { id: string; materialId: string; qty: number; eta: string; source: "supplier" | "transfer" };
type MaterialNeed = { materialId: string; net: number; gross: number; allocated: number; incomingByNeed: number;
                      gap: number; reservedByOthers: { orderId: string; qty: number }[] };
type OrderStatus = { kind: "ready" } | { kind: "short"; orderBy: string; daysLeft: number }
                 | { kind: "late"; earliest: string; lateByDays: number } | { kind: "incoming"; eta: string }
                 | { kind: "missing-bom" };
type OrderRequirement = { order: Order; needs: MaterialNeed[]; status: OrderStatus; mainMaterialId: string | null };
computeRequirements(input: { orders: Order[]; materials: Material[]; incoming: Incoming[];
                             reservedOutside: Record<string, number>; today: string }): OrderRequirement[]
orderByStatus(needBy: string, leadTimeDays: number, today: string): { orderBy: string; daysLeft: number }
                                                                  | { earliest: string; lateByDays: number }
```
  Rules: gross per material = `grossRequirement(qty × perUnit, wasteRate)` (reuse `src/domain/planning.ts`); available = `onHand − reservedOutside[materialId]` floored at 0; allocate available to orders sorted by priority asc, then needBy asc; incomingByNeed = incoming with `eta <= needBy` not already consumed by a higher-priority order; gap = max(0, gross − allocated − incomingByNeed). Status: missing-bom if bom null; else if every gap 0 → ready if no incoming used, else incoming(latest eta used); else short/late by `orderByStatus` (order-by = needBy − leadTime; if order-by < today → late with earliest = today + leadTime).
- PlanningStore: `usePlanning()` returns `{ materials, orders, incoming, movements, requests, purchaseDecisions, requirements, today, setPriority(orderId, n, reason), recordCount(materialId, qty, reason), issueMaterial({ materialId, orderId, qty, wastedQty }), requestMaterials({ orderId, materialId, qty, note }), fulfilRequest(id), decidePurchase({ materialId, qty, decision: "approved" | "rejected", note }) }`. Each mutation calls the existing DemoStore `log(...)` (audit row with `object` = order or material id) and `notify` where the prototype did. Dataset reads DemoStore `scenario`: "Baseline • 20% approved" → oak waste 0.20; "Missing BOM" → SO-26041 bom null; "No shortages" → oak onHand 400; "Stale stock" → oak countedAt 9 days before today.

- [ ] **Step 1: Failing tests** in `requirements.test.ts`:
  - `SO-26041 baseline: 40 tables × 4 panels, waste 10%, onHand 100, reserved 20 → gross 178, gap 98` and with waste 0.20 → gap 120 (parity with the prototype figures).
  - `shared material allocation`: two orders on MAT-OAK-PNL, priorities 1 and 2 → priority 1 allocated first; order 2's `reservedByOthers` names order 1 and its gap grows accordingly; swapping priorities swaps who is short.
  - `orderByStatus("2026-11-20", 90, "2026-11-18")` → `{ earliest: "2027-02-16", lateByDays: 88 }`; `orderByStatus("2026-12-20", 7, "2026-11-18")` → `{ orderBy: "2026-12-13", daysLeft: 25 }`.
  - `missing BOM → status missing-bom, needs []`; `incoming before need date covers gap → status incoming with that eta`; `incoming after need date does not count`.
  - Dataset sanity: `computeRequirements` on `data.ts` baseline gives exactly: SO-26041 late, SO-26047 short, SO-26043 incoming, SO-26042 ready, SO-26050 ready (dataset values chosen to make this true; mirror the mockup's five orders and materials MAT-OAK-PNL, MAT-STEEL-KIT, MAT-FABRIC, MAT-WAL-TOP).
  - `PlanningStore.test.tsx`: `setPriority` re-sorts allocation and writes an audit entry via the mocked `log`; `recordCount` without a reason throws/refuses; `issueMaterial` lowers onHand by qty + wastedQty and appends a movement.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement with ISO date strings and UTC date math only.
- [ ] **Step 4:** Run tests, typecheck, `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(planning): requirement, allocation and order-by calculations on a multi-order dataset`.

### Task 5: Requirements screen

**Files:**
- Create: `src/features/planning/RequirementsScreen.tsx`, `src/features/planning/OrderPanel.tsx`, `src/features/history/HistoryTab.tsx`, `src/features/planning/requirements.screen.test.tsx`
- Modify: `src/app/routes.tsx` (map `requirements`), `src/i18n/vi.ts`

**Interfaces:** Consumes Task 2 kit, Task 3 `?open`/`?filter` params, Task 4 `usePlanning`. Produces `HistoryTab({ object: string })` (uses `useAuditLog({ object })`, newest first, "No changes recorded yet" empty state) — reused by Tasks 6, 7, 9, 10.

- Status strip: Open orders · Short (attention) · Late (late) · Waiting on incoming · Ready — each filters.
- Chips: All · Short only (`short`, includes late) · Ready · Missing BOM. Search over order id, customer, product, material id.
- Columns: Order (code + customer/product), Need by, Demand (pcs), Main material (code + name), Gap (unit of that material, signed, amber/red), Status (StatusLabel: "Late by N days", "Short, order in N days", "Incoming 22 Nov", "Ready", "Missing BOM"), Priority (number input 1–99 with `aria-label "Priority for SO-…"`; change opens a small reason prompt; info tooltip "1 is built first. Stock is reserved in priority order."). Default sort: priority asc.
- Order panel tabs: Materials · Movements · History. Materials shows per-material sentences (BOM per unit, gross with waste % and its source "Approved waste rate 10%", on hand + "Stock counted 18 Nov 08:40 by Lan", reserved-by-others sentence, arriving before need date, gap) and a Callout: late → red "Can't make 20 Nov. Earliest with a new purchase: 16 Feb 2027." with actions "Review purchase suggestion", "Request transfer from warehouse", "Move the need date" (the last opens a note-to-planner prompt that logs a request; no schema change); short → amber "Order <qty> <unit> by <date> (<n> days left)"; missing BOM → red "Add the bill of materials in Import to calculate this order" with link to Import for admins. Actions: "Review purchase suggestion" → `/planning/purchases?open=<materialId>`; "Request materials" → form (material, qty with unit, note) → `requestMaterials`, toast "Request sent to the warehouse".
- Export button → CSV of the visible rows (uses `src/lib/csv.ts` `toCsv(columns, rows)` + `downloadCsv(name, text)`; create both here with a unit test for quoting commas/quotes/newlines).

- [ ] **Step 1: Failing tests** (`requirements.screen.test.tsx`, render inside the providers the existing page tests use): planner sees 5 rows sorted by priority; SO-26041 row has `data-flag="late"`; clicking "Short only" shows 2 rows and "2 of 5"; ArrowDown+Enter on a row opens the panel with heading "SO-26041" and URL `?open=SO-26041`; late callout text contains "Can't make 20 Nov"; changing SO-26047 priority to 1 with a reason re-allocates (its gap shrinks, SO-26041 gap grows) and logs; Export produces CSV whose header row matches visible column headers; `csv.test.ts` quoting cases.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Tests, typecheck, `npm test`, build → PASS.
- [ ] **Step 5:** Commit `feat(planning): requirements screen with priority, readiness and shortages folded in`.

### Task 6: Stock screen (usage, wastage and requests folded in)

**Files:** Create `src/features/planning/StockScreen.tsx`, `MaterialPanel.tsx`, `RequestPanel.tsx`, `stock.screen.test.tsx`; modify `routes.tsx`, `vi.ts`.

- Strip: Materials · Below need (attention) · Stale counts (counted > 7 days ago) · Open requests. Chips: All · Short · Stale · Open requests (`requests`, switches table to requests: id, order, material, qty+unit, requested by/at, status).
- Columns: Material (code + name), On hand (unit), Reserved, Available, Arriving (next eta), Counted (relative, red when stale), Status.
- Material panel tabs: Overview (numbers + which orders reserve it + "Record count" form: counted qty + required reason → `recordCount`, label "Counted on-hand quantity" and "Reason (required)", button "Save count") · Movements (table of issued/returned/counted/received with wasted qty; "Issue to production" form: order, qty, wasted qty → `issueMaterial`; warehouse and planners only) · History (`HistoryTab`).
- Request panel (open from requests view): details + "Mark as issued" (warehouse) → `fulfilRequest` + `issueMaterial`.

- [ ] **Step 1: Failing tests:** Lan (warehouse) records count 42 with reason → MAT-OAK-PNL row shows "42 panels" and Requirements for SO-26041 recomputes; empty reason disables "Save count" with the helper "Add a reason so the change can be audited"; issuing 10 with 2 wasted lowers on hand by 12 and adds a movement row "Issued 10, wasted 2"; a request created in Task 5's flow appears under Open requests and "Mark as issued" closes it; planner without warehouse role does not see "Mark as issued".
- [ ] **Step 2–4:** FAIL → implement → PASS (tests, typecheck, `npm test`, build).
- [ ] **Step 5:** Commit `feat(planning): stock screen with movements, wastage and material requests`.

### Task 7: Purchases screen

**Files:** Create `src/features/planning/PurchasesScreen.tsx`, `PurchasePanel.tsx`, `purchases.screen.test.tsx`; modify `routes.tsx`, `vi.ts`.

- One suggestion row per material with a total gap > 0 across orders: Material, Suggested qty (unit; = total gap rounded up to supplier MOQ if the dataset gives one), Supplier, Lead time (days), Order by / "Late" status, Orders affected (codes), Decision.
- Panel: why (list of orders with their gaps), editable quantity (integer ≥ 1, error near field), "Approve purchase" / "Reject" with note (planning_supervisor and admin only; planner sees "Send for approval", which notifies Mai via existing `notify`), History tab. Approving records `decidePurchase` and the requirement's incoming gains an Incoming with eta = today + leadTime.

- [ ] **Step 1: Failing tests:** Mai sees MAT-OAK-PNL suggestion with qty equal to the sum of SO-26041 and SO-26047 gaps; qty "0" shows "Enter a whole number of 1 or more" next to the field and disables Approve; approving changes the row to "Approved" and adds the incoming (Requirements SO-26047 status updates); Minh sees "Send for approval", not "Approve purchase".
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(planning): purchase suggestions screen`.

### Task 8: Dashboard

**Files:** Create `src/features/dashboard/DashboardScreen.tsx`, `dashboard.screen.test.tsx`; modify `routes.tsx`, `vi.ts`.

- Per role, a short "Needs you" list (max 5 rows, each a link to the exact `?open=` target) and a status strip of that role's counts: shipping roles → documents to review, cross-check issues open, approvals waiting; planning roles → late orders, short orders, purchases awaiting decision, stale counts; warehouse → open requests, stale counts; admin → both groups. "Export" downloads a CSV summary (replaces the Report page). Empty state: "Nothing needs you right now." No charts.

- [ ] **Step 1: Failing tests:** Minh's dashboard lists SO-26041 first with "Late by 88 days" and links to `/planning/requirements?open=SO-26041`; Grace's shows cross-check/approval counts from DemoStore; Lan's shows open requests; Export CSV has one row per strip item.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(dashboard): role dashboard with needs-you list and export`.

### Task 9: Shipments and Approvals

**Files:** Create `src/features/shipments/ShipmentsScreen.tsx`, `UploadFlow.tsx`, `DocumentPanel.tsx`, `ApprovalsScreen.tsx`, `ApprovalPanel.tsx`, `shipments.screen.test.tsx`; modify `routes.tsx`, `vi.ts`.

**Interfaces:** Consumes the existing DemoStore 6B state and actions unchanged (`documents`, `documentTypes`, `extractionState`, `fieldConfidence`, `extractionBlockers`, `extractionConfirmed`, `setSentToCrosscheck`, `uploadStatus`, scenario flags, `approval`, `setApproval`, `canApproveDoc`, `shipmentReady`, `log`, `notify`, …). Read `src/features/documents/*.tsx` and `src/features/approvals/*.tsx` for the behaviours to keep; the visuals are replaced.

- Shipments table: one row per shipment set (SO-1024 …): reference, supplier, documents (n of 3 with missing types named), extraction status, cross-check status, approval status. "Upload documents" button opens `UploadFlow` as a panel: drop zone (real `<input type="file">` with label), per-file type select, every scenario error (unsupported type, > 10 MB, duplicate, unreadable, nothing uploaded) shown next to the file with how to fix it, then "Read documents" with progress text.
- Document panel tabs: Fields (each extracted field: value, confidence as words "High/Needs check" + %, source snippet; low-confidence fields first; "Confirm all high-confidence fields"; per field "Confirm from original" / edit with reason) · Original (the sample document view the extraction page already renders) · History. Sticky action: "Send to cross-check" (disabled with the blocker list until extraction is confirmed).
- Approvals (`/shipments/approvals`): queue table (order ref, supplier, issues resolved n/m, waiting since); panel with the cross-check summary, decision note, "Approve shipment" / "Return to shipping staff" (Mr Lim / admin only), History.

- [ ] **Step 1: Failing tests:** Grace uploads via the flow in Baseline and sees 3 documents read; in "File over 10 MB" scenario the error sits next to the file; in the panel "Confirm all high-confidence fields" then confirming the rest enables "Send to cross-check", after which Cross-check count badge in the nav shows 3; Mr Lim approves from Approvals with a note and the row leaves the queue; Grace cannot see "Approve shipment".
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(shipments): shipments, upload, extraction review and approvals on the new shell`.

### Task 10: Cross-check

**Files:** Create `src/features/shipments/CrosscheckScreen.tsx`, `IssuePanel.tsx`, `crosscheck.screen.test.tsx`; modify `routes.tsx`, `vi.ts`.

- Table of issues for sets sent to cross-check: issue, document vs order values, severity, status. Empty state before anything is sent: "No document sets sent to cross-check yet. Send one from Shipments." with a link.
- Issue panel: side-by-side values (document / order / difference), three outcomes as a radiogroup — "Correct the value" (verified value + evidence note), "Accept the difference" (reason), "Ask the supplier" (prefilled email from `clarificationEmailText`, "Copy email", "Mark as sent") — each with the existing DemoStore actions (`resolveIssue`, `acceptIssue`, `copyClarificationEmail`, `markClarificationSent`); History tab. When all resolved: Callout "All issues resolved" + "Send for approval".

- [ ] **Step 1: Failing tests:** after sending SO-1024 (helper reusing Task 9 flow or seeding DemoStore state), 3 issues show; resolving "qty" with a value and note marks it resolved and the strip shows 2 open; "Ask the supplier" copies text containing the order ref; resolving all shows "Send for approval" which puts SO-1024 in the Approvals queue.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(shipments): cross-check issues screen`.

### Task 11: Import, Settings, Login restyle

**Files:** Modify `src/features/admin/ImportPage.tsx`, `src/features/settings/SettingsPage.tsx`, `src/auth/LoginPage.tsx`, `src/features/demo/DemoControls.tsx`, their tests only where selectors change; `vi.ts`.

- Same behaviour, new kit components and tokens: Import as a step list (choose type → choose file → preview table with row errors inline → import), Settings as a single form column (language, theme, text size), Login centered card on `--surface` with the K monogram. Demo controls become a `Drawer` from the user menu (keep labels "Scenario preset", "Reset…", "Reset sample data" used by e2e).

- [ ] **Step 1:** Update the existing tests' selectors first where class names change (role/label queries preferred) → FAIL where markup not yet changed. **Step 2:** Implement. **Step 3:** `npm test`, typecheck, build → PASS. **Step 4:** Commit `feat(ui): import, settings, login and demo controls on the new kit`.

### Task 12: Remove the old views, old CSS, and rewrite e2e

**Files:**
- Delete: `src/features/documents/*Page.tsx`, `src/features/approvals/*Page.tsx`, `src/features/crosscheck/*Page.tsx`, `src/features/planning/*Page.tsx`, `src/features/audit/AuditPage.tsx` (keep `api.ts`), `src/features/notifications/NotificationsPage.tsx` (keep api), `src/features/dashboard/DashboardPage.tsx`, `src/features/shared/*`, unused parts of `src/features/demo/ModalView.tsx` (delete the file if nothing renders it), `src/styles/app.css` (move any still-needed rules into `kit.css`), unused `src/ui` components (`Card`, `Badge`, `Icon` if unreferenced) and `src/i18n/viInterface.ts` entries only referenced by deleted files.
- Modify: `src/main.tsx`, `e2e/demo-parity.spec.ts` → rename `e2e/core-flows.spec.ts`, `e2e/access.spec.ts`, `e2e/settings.spec.ts` selectors, `src/features/demo/DemoStore.tsx` (remove state used only by deleted views: wastage review, priority weights, readiness, usage drafts, requisition/slip state superseded by PlanningStore).
- Test: `e2e/core-flows.spec.ts`, `e2e/responsive.spec.ts`

- [ ] **Step 1: Write e2e** `core-flows.spec.ts`: (a) Minh opens Requirements, SO-26041 panel shows gap "98 panels"; Demo controls "Baseline • 20% approved" → "120 panels"; "Baseline" → "98 panels". (b) Lan records count 42 on Stock with reason; Mai sees the change in SO-26041's History tab; Reset sample data clears it (same assertions as today's test, via History tab instead of /audit). (c) Grace completes upload → fields → send; Cross-check shows 3 issues for SO-1024. `responsive.spec.ts`: for each of the 9 screens as admin at 390×844 and 1024×768, assert `scrollWidth <= innerWidth`, the main heading visible, and (1024) opening a row shows the panel as a dialog overlay that Esc closes. `access.spec.ts`: role matrix on the 9 views + one legacy redirect.
- [ ] **Step 2:** Run e2e locally (Docker + `npm run db:start` + seed as in carry-over doc) → new specs FAIL only where deletions/removals pending.
- [ ] **Step 3:** Delete the old files, remove dead DemoStore state, fold remaining CSS; `grep -rn "fonts.googleapis\|row-link\|className=\"card\"" src` returns nothing.
- [ ] **Step 4:** `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` → all PASS.
- [ ] **Step 5:** Commit `refactor: remove prototype views and styles; e2e for core flows and responsive layout`.
