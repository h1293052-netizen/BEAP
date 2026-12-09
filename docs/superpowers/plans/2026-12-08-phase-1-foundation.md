# Phase 1: Foundation, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single 9,200-line prototype into a structured React app backed by Supabase. That means real logins and roles, a real address for every screen, database security rules, a persistent audit log and notifications, saved settings, data import, a phone-friendly shell, and a Demo workspace that behaves exactly like the prototype.

**Architecture:** Pure business logic moves to `src/domain/` with unit tests. Postgres schema, security rules and seed data live in `supabase/` and are tested with pgTAP. The app shell, auth, routing, preferences, audit and notifications are rebuilt properly. The 6B and 6C screens are moved out of `App.tsx` into feature folders unchanged and run on a `DemoStore` (the prototype's state, moved as-is). Phases 2 and 3 replace each feature's data source with Supabase.

**Tech Stack:** React 19, TypeScript 5 strict, Vite 7, Tailwind 4 plus the existing CSS, react-router 8, @tanstack/react-query 5, @supabase/supabase-js 2, Supabase CLI 3 (local stack in Docker), Vitest 5 with @testing-library/react and jsdom, pgTAP via `supabase test db`, @playwright/test **1.63.0** (pinned to the browser already installed here), papaparse and read-excel-file.

**Spec:** `docs/superpowers/specs/2026-12-08-koda-platform-design.md` (sections 5, 6, 9, 11, 12, 13 and 14.3 apply to this phase).

## Global Constraints

- Supabase project region `ap-southeast-1` (Singapore). The local stack is used for development and tests.
- Roles (Postgres enum `app_role`): `shipping_staff`, `shipping_head`, `planner`, `planning_supervisor`, `warehouse`, `admin`.
- Workspaces (enum `workspace_kind`): `live`, `demo`. Every business table has `workspace workspace_kind not null`, and security rules restrict rows to the caller's workspace.
- Demo accounts: `grace@kodaflow.demo` (shipping_staff), `lim@kodaflow.demo` (shipping_head), `minh@kodaflow.demo` (planner), `mai@kodaflow.demo` (planning_supervisor), `lan@kodaflow.demo` (warehouse). Password `demo1234`. Demo workspace only.
- Demo persona names (used inside DemoStore): Grace, Mr Lim, Minh, Mai, Lan, matching the roles above in that order.
- Text sizes: small 90%, default 100%, large 115%, extra-large 130%.
- Upload limits stay as in the prototype: `.pdf .xlsx .xls .jpg .jpeg .png`, 10 MB.
- Times are shown in `Asia/Singapore`, formatted `18 Nov 2026 · 09:10 SGT`.
- The audit log can only be added to. UPDATE and DELETE are rejected for every role, including the table owner via trigger.
- The anthropic key and the service-role key never appear in browser code or `VITE_*` variables.
- No model identifiers in commits or code comments.
- Translation: new or rebuilt screens use `t()`. Screens moved unchanged keep the prototype's on-screen text rewriting, through `useAutoTranslate` (Task 3), until phases 2 and 3 rebuild them. This is a temporary bridge, tracked so it gets removed at the end of phase 3.

## Review Focus

1. **Session expires during work.** The user is sent to `/login?next=<path>` and returns to the same screen after signing in. Test in Task 8.
2. **Account disabled while signed in** (`profiles.disabled = true`). Database rules return no rows and the app shows "Your account is disabled". Tests in Task 5 (pgTAP) and Task 8 (component).
3. **Pasted address for a screen the role can't use.** It shows the lock screen naming the role required, never a blank page or a redirect loop. Test in Task 9.
4. **Import files with a byte-order mark, Vietnamese diacritics, `"1,200"` quantities, or SKUs with leading zeros (`00123`).** Text is kept exactly, thousands separators are parsed, and leading zeros are never dropped. Tests in Task 12.
5. **Two demo users reset the Demo workspace at the same moment.** The reset is atomic and the seed rows are never duplicated. Test in Task 7 (pgTAP, two calls in one test, then count rows).

---

## File structure (end of phase 1)

```
src/
  main.tsx                     providers: QueryClient, Auth, Preferences, I18n, Router
  app/
    routes.tsx                 route table (View ↔ path), RequireAuth, RequireView
    access.ts                  role → views, persona mapping, preferredRoleForView
    AppShell.tsx               sidebar, top bar, mobile drawer, outlet
    LockedView.tsx             access-denied screen (incl. "can't approve own check")
  auth/
    AuthProvider.tsx           session + profile, signIn, signOut
    LoginPage.tsx
  prefs/PreferencesProvider.tsx  lang, theme, textSize, notify switches (profiles)
  i18n/
    en.ts vi.ts viInterface.ts   dictionaries moved from App.tsx
    index.ts                     t(), I18nProvider, useT(), translateInterfaceText, useAutoTranslate
  lib/
    supabase.ts                createClient from VITE_ env
    database.types.ts          generated
    time.ts                    formatSgt(date)
  domain/                      pure, unit-tested
    dates.ts  sku.ts  clarification.ts  planning.ts  priorities.ts  import.ts
  ui/                          Icon Badge Button Card Empty Field Modal Toast Skeleton ErrorState
  features/
    audit/AuditPage.tsx  audit/api.ts
    notifications/NotificationsPage.tsx  notifications/api.ts  notifications/useUnreadCount.ts
    settings/SettingsPage.tsx
    admin/ImportPage.tsx  admin/api.ts
    dashboard/DashboardPage.tsx
    documents/*  crosscheck/*  approvals/*      (moved 6B screens)
    planning/*                                  (moved 6C screens)
    demo/DemoStore.tsx  demo/DemoControls.tsx  demo/data.ts  demo/ModalView.tsx
  styles/app.css               moved from index.css (body min-width removed)
supabase/
  config.toml
  migrations/20261208000001_core.sql
  migrations/20261208000002_master_data.sql
  migrations/20261208000003_demo_reset.sql
  tests/*.test.sql             pgTAP
scripts/seed-demo.ts  scripts/create-admin.ts
e2e/*.spec.ts  playwright.config.ts
.github/workflows/ci.yml
```

---

### Task 1: Test tooling and date, SKU and clarification logic

**Files:**
- Modify: `package.json`, `vite.config.ts` (add `test` block: `environment: "jsdom"`, `globals: true`, `include: ["src/**/*.test.ts?(x)"]`)
- Create: `src/domain/dates.ts`, `src/domain/sku.ts`, `src/domain/clarification.ts`
- Test: `src/domain/dates.test.ts`, `src/domain/sku.test.ts`, `src/domain/clarification.test.ts`

**Interfaces:**
- Produces:
  - `isValidExtractionDate(value: string, today: Date): boolean`. Moved from `App.tsx:697`, with `today` replacing the fixed demo date.
  - `nearMissKind(field: string, observed: string, expected: string): "swap" | "one" | null` (from `App.tsx:756`)
  - `fieldLabel(field: string): string`
  - `type Issue = { id: string; doc: string; field: string; observed: string; expected: string; effective: string; reason: string; excerpt: string; impact: string }`
  - `clarificationDraft(issue: Issue, ctx: { orderRef: string; customer: string; sender: string; recipients: { value: string; docs: string[] }[] }): { to: string; subject: string; body: string }`

- [ ] **Step 1: Add dev dependencies and scripts**

Run: `npm i -D vitest@5 @testing-library/react@16 @testing-library/jest-dom jsdom`, and add `"test": "vitest run"` and `"test:watch": "vitest"` to scripts.

- [ ] **Step 2: Write failing tests**

```ts
// dates.test.ts
const today = new Date(Date.UTC(2026, 10, 18));
it("accepts a real DD/MM/YYYY date within a year", () => expect(isValidExtractionDate("18/11/2026", today)).toBe(true));
it("rejects 31/02/2026", () => expect(isValidExtractionDate("31/02/2026", today)).toBe(false));
it("rejects MM/DD order that overflows", () => expect(isValidExtractionDate("11/18/2026", today)).toBe(false));
it("rejects dates more than a year away", () => {
  expect(isValidExtractionDate("17/11/2025", today)).toBe(false);
  expect(isValidExtractionDate("19/11/2027", today)).toBe(false);
});
it("rejects other formats", () => expect(isValidExtractionDate("2026-11-18", today)).toBe(false));

// sku.test.ts
it("detects adjacent swap", () => expect(nearMissKind("SKU", "DT-OAK-108", "DT-OAK-180")).toBe("swap"));
it("detects one-character difference", () => expect(nearMissKind("SKU", "DT-OAK-181", "DT-OAK-180")).toBe("one"));
it("ignores non-SKU fields and equal values", () => {
  expect(nearMissKind("Quantity", "118", "120")).toBeNull();
  expect(nearMissKind("SKU", "DT-OAK-180", "DT-OAK-180")).toBeNull();
});
it("ignores different lengths", () => expect(nearMissKind("SKU", "DT-OAK-1800", "DT-OAK-180")).toBeNull());

// clarification.test.ts: uses the prototype's qty issue (App.tsx:719) and recipients (App.tsx:772)
it("addresses the factory team for PL-1024 and fills subject/body", () => {
  const d = clarificationDraft(qtyIssue, { orderRef: "SO-1024", customer: "Customer A", sender: "Grace", recipients });
  expect(d.to).toBe("Vietnam factory team · factory-vn@kodaflow.demo");
  expect(d.subject).toBe("SO-1024: please confirm quantity on PL-1024");
  expect(d.body).toContain("Value on PL-1024: 118");
  expect(d.body).toContain("Value on our order record: 120");
  expect(d.body.endsWith("Grace, Shipping, Koda")).toBe(true);
});
```

- [ ] **Step 3: Run `npx vitest run src/domain`.** Expected: FAIL (modules not found).
- [ ] **Step 4: Implement the three modules** by moving the prototype functions and adding the `today` and `ctx` parameters.
- [ ] **Step 5: Run `npx vitest run src/domain`.** Expected: all PASS.
- [ ] **Step 6: Commit** `feat(domain): extract date, SKU and clarification logic with tests`

---

### Task 2: Planning and priority calculations

**Files:**
- Create: `src/domain/planning.ts`, `src/domain/priorities.ts`
- Test: `src/domain/planning.test.ts`, `src/domain/priorities.test.ts`

**Interfaces:**
- Produces (all rates are fractions 0 ≤ r < 1 unless named `Pct`):
  - `availableStock(onHand: number, reserved: number): number`. Returns max(0, onHand − reserved).
  - `grossRequirement(netQty: number, wastageRate: number): number`. Returns ceil(netQty / (1 − rate)).
  - `shortageGap(gross: number, available: number, confirmedSupply: number): number`. Returns max(0, gross − available − supply).
  - `usageWastageRate(records: { input: number; net: number }[]): number`. Returns round((Σinput − Σnet) / Σinput × 100) / 100, or 0 when Σinput is 0.
  - `isValidManualRatePct(text: string): boolean`. Matches `/^\d+(\.\d{1,2})?$/`, and 0 ≤ n < 100.
  - `readiness(input: { qty: number; perUnit: number; hoursPerUnit: number; capacityHours: number; moq: number; wastageRate: number; leftoverStock: number }): { needed: number; hours: number; matOk: boolean; capOk: boolean; moqOk: boolean; ready: boolean; completable: number }`
  - `priorityScore(scores: { customer: number; penalty: number; due: number }, weights: { customer: number; penalty: number; due: number }): number`. Returns the weighted average rounded to an integer. Throws `RangeError` if the weights don't add up to 100.

- [ ] **Step 1: Write failing tests that pin the prototype's numbers**

```ts
it("prototype baseline: 160 net at 10% → 178 gross; 100 on hand, 20 reserved → gap 98", () => {
  const gross = grossRequirement(160, 0.1);
  expect(gross).toBe(178);
  expect(shortageGap(gross, availableStock(100, 20), 0)).toBe(98);
});
it("20% approved scenario → 200 gross, gap 120", () =>
  expect(shortageGap(grossRequirement(160, 0.2), 80, 0)).toBe(120));
it("confirmed supply closes the gap", () => expect(shortageGap(178, 80, 98)).toBe(0));
it("usage history 14–17 Nov → 20% wastage", () =>
  expect(usageWastageRate([{ input: 50, net: 40 }, { input: 30, net: 24 }, { input: 20, net: 16 }])).toBe(0.2));
it("no usage → 0", () => expect(usageWastageRate([])).toBe(0));
it("manual rate validation", () => {
  expect(isValidManualRatePct("20")).toBe(true);
  expect(isValidManualRatePct("12.55")).toBe(true);
  expect(isValidManualRatePct("100")).toBe(false);
  expect(isValidManualRatePct("12.555")).toBe(false);
  expect(isValidManualRatePct("-1")).toBe(false);
});
it("readiness for 10 extra units at 10% (prototype defaults)", () => {
  const r = readiness({ qty: 10, perUnit: 4, hoursPerUnit: 0.5, capacityHours: 8, moq: 10, wastageRate: 0.1, leftoverStock: 0 });
  expect(r).toMatchObject({ needed: 45, hours: 5, matOk: false, capOk: true, moqOk: true, ready: false });
});
it("insufficient capacity (4 h) fails capOk", () =>
  expect(readiness({ qty: 10, perUnit: 4, hoursPerUnit: 0.5, capacityHours: 4, moq: 10, wastageRate: 0.1, leftoverStock: 100 }).capOk).toBe(false));
it("priority score with default weights 40/30/30", () =>
  expect(priorityScore({ customer: 100, penalty: 100, due: 100 }, { customer: 40, penalty: 30, due: 30 })).toBe(100));
it("priority weights must total 100", () =>
  expect(() => priorityScore({ customer: 1, penalty: 1, due: 1 }, { customer: 50, penalty: 30, due: 30 })).toThrow(RangeError));
```

- [ ] **Step 2: Run `npx vitest run src/domain/planning.test.ts src/domain/priorities.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement.** `readiness.completable` = floor(leftoverStock × (1 − rate) / perUnit), as in `App.tsx:7215`.
- [ ] **Step 4: Run the tests again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(domain): planning and priority calculations with tests`

---

### Task 3: Translation module

**Files:**
- Create: `src/i18n/en.ts`, `src/i18n/vi.ts`, `src/i18n/viInterface.ts` (moved from `App.tsx:996-1860`), `src/i18n/index.tsx`
- Test: `src/i18n/i18n.test.tsx`

**Interfaces:**
- Produces:
  - `type Lang = "en" | "vi"`
  - `translate(lang: Lang, key: string, vars?: Record<string, string | number>): string`. Looks up `viInterface`, then `vi` (for vi), then `en`, then the key itself. `{name}` placeholders are replaced from `vars`.
  - `I18nProvider({ lang, children })`, `useT(): (key: string, vars?) => string`, `useLang(): Lang`
  - `translateInterfaceText(text: string): string`. Moved unchanged from `App.tsx`, including its regex cases.
  - `useAutoTranslate(rootRef: React.RefObject<HTMLElement>, lang: Lang): void`. The prototype's tree-walker effect, which skips `.paper`, `[data-preserve-language]`, SCRIPT, STYLE and OPTION.

- [ ] **Step 1: Write failing tests**

```tsx
it("translates interface strings", () => expect(translate("vi", "Production readiness")).toBe("Sẵn sàng sản xuất"));
it("falls back to English then key", () => {
  expect(translate("vi", "Totally unknown")).toBe("Totally unknown");
  expect(translate("en", "Production readiness")).toBe("Production readiness");
});
it("interpolates", () => expect(translate("en", "{count} open issues", { count: 3 })).toBe("3 open issues"));
it("keeps prototype regex translations", () =>
  expect(translateInterfaceText("3 fields confirmed")).toBe("3 trường đã xác nhận"));
it("useAutoTranslate rewrites text but not .paper content", () => {
  // render <div ref><p>Production readiness</p><div class="paper">Production readiness</div></div> with lang "vi"
  // expect first p → "Sẵn sàng sản xuất", .paper unchanged
});
```

- [ ] **Step 2: Run `npx vitest run src/i18n`.** Expected: FAIL.
- [ ] **Step 3: Move the dictionaries and implement the module.** Check that no duplicate keys remain (`tsc` reports TS1117 if they do).
- [ ] **Step 4: Run the tests and `npx tsc --noEmit`.** Expected: PASS, with no errors.
- [ ] **Step 5: Commit** `feat(i18n): dictionaries, t() and auto-translate bridge`

---

### Task 4: UI kit and stylesheet

**Files:**
- Create: `src/ui/{Icon,Badge,Button,Card,Empty,Field,Modal,Toast,Skeleton,ErrorState}.tsx`, `src/ui/index.ts`
- Move: `src/index.css` → `src/styles/app.css`. Delete `min-width: 1180px` from `body`, and add `.skeleton` (pulsing block using `--border`) and `.error-state` styles that use the existing tokens.
- Test: `src/ui/ui.test.tsx`

**Interfaces:**
- Produces: the prototype's component props unchanged (`App.tsx:882-995`), plus:
  - `Modal({ title, open, onClose, children, footer })`: `role="dialog"`, `aria-modal`, closes on Escape, keeps keyboard focus inside the dialog.
  - `Toast({ message })`: `role="status"`.
  - `Skeleton({ lines?: number; height?: number })`
  - `ErrorState({ title, body, onRetry? })`

- [ ] **Step 1: Write failing tests.** Button `disabled` sets the `disabled` attribute and shows `title` as a tooltip. Modal closes on Escape and the dialog has `aria-modal="true"`. ErrorState renders a retry button only when `onRetry` is given. Skeleton renders `lines` rows.
- [ ] **Step 2: Run `npx vitest run src/ui`.** Expected: FAIL.
- [ ] **Step 3: Move the components and implement Modal, Toast, Skeleton and ErrorState.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): shared UI kit and stylesheet`

---

### Task 5: Supabase core schema and security rules

**Files:**
- Create: `supabase/config.toml` (`npx supabase init`; set `project_id = "kodaflow"`, `[auth] enable_signup = false`), `supabase/migrations/20261208000001_core.sql`, `supabase/tests/core.test.sql`
- Modify: `package.json`. Add dev dependency `supabase@3` and scripts `db:start` (`supabase start -x studio,imgproxy,vector,logflare,supavisor`), `db:reset`, `db:test` (`supabase test db`), and `db:types` (`supabase gen types typescript --local > src/lib/database.types.ts`).

**Interfaces:**
- Produces (SQL):
  - enums `app_role`, `workspace_kind` (values in Global Constraints)
  - `profiles(id uuid pk references auth.users on delete cascade, workspace workspace_kind not null, display_name text not null, role app_role not null, lang text not null default 'en' check (lang in ('en','vi')), theme text not null default 'light' check (theme in ('light','dark')), text_size text not null default 'default' check (text_size in ('small','default','large','extra-large')), notify_activity bool not null default true, notify_planning bool not null default true, weekly_email bool not null default true, disabled bool not null default false, created_at timestamptz default now())`
  - `app_settings(workspace workspace_kind pk, monthly_ai_budget_sgd numeric(10,2), sgd_per_usd numeric(8,4) not null default 1.35, stale_stock_days int not null default 3)`
  - `audit_log(id bigint identity pk, workspace, actor_id uuid, actor_name text, actor_role app_role, feature text, object text, action text, original text, effective text, reason text, view text, created_at timestamptz not null default now())`
  - `notifications(id bigint identity pk, workspace, recipient_role app_role null, recipient_id uuid null, source text, object text, issue text, view text, created_at timestamptz default now())` plus `notification_reads(notification_id, user_id, read_at, pk(notification_id,user_id))`
  - Functions (security definer, `stable`, `search_path = ''`): `app.current_workspace() returns workspace_kind`, `app.current_role() returns app_role`, `app.is_active() returns bool` (a profile exists and isn't disabled), `app.has_role(variadic roles app_role[]) returns bool`
  - `app.log(feature text, object text, action text, original text, effective text, reason text, view text) returns bigint`: inserts using the caller's workspace, id, name and role. This is the only way the browser writes to the audit log.
  - Trigger `audit_log_immutable` that raises an exception on UPDATE or DELETE.
  - Security rules: `profiles` select is the caller's own row, plus all rows in the same workspace for `admin`. A user may update only `lang, theme, text_size, notify_*, weekly_email` on their own row (column grants). `audit_log` select only in the same workspace, by `shipping_head, planning_supervisor, admin, shipping_staff`. Shipping staff see only `feature = 'AI Document Checking'`, and planning supervisors see everything in their workspace (matching the prototype, where the audit view belongs to Grace, Mr Lim and Mai). `audit_log` insert happens only through `app.log`. `notifications` select is the same workspace with a matching recipient_id or recipient_role, or both null. Every policy requires `app.is_active()`.

- [ ] **Step 1: Write the failing pgTAP tests.** Use `tests.create_supabase_user` / `tests.authenticate_as` from the `basejump-supabase_test_helpers` pattern, or plain `set local role authenticated; set local request.jwt.claims`:

```sql
select plan(9);
-- setup: grace (demo, shipping_staff), lim (demo, shipping_head), admin1 (live, admin), dis (demo, planner, disabled)
select is((select count(*) from profiles)::int, 1, 'grace sees only her profile');
select throws_ok($$update profiles set role='admin' where id = auth.uid()$$, '42501', null, 'cannot change own role');
select lives_ok($$update profiles set lang='vi' where id = auth.uid()$$, 'can change own language');
select lives_ok($$select app.log('AI Document Checking','SO-1024','Test','a','b','r','documents')$$, 'can log');
select throws_ok($$update audit_log set action='x'$$, null, null, 'audit_log is append-only (update)');
select throws_ok($$delete from audit_log$$, null, null, 'audit_log is append-only (delete)');
-- as admin1 (live): demo rows invisible
select is((select count(*) from audit_log)::int, 0, 'live admin cannot see demo audit');
-- as dis (disabled): nothing visible
select is((select count(*) from profiles)::int, 0, 'disabled user sees nothing');
select is((select count(*) from notifications)::int, 0, 'disabled user sees no notifications');
select * from finish();
```

- [ ] **Step 2: Run `npm run db:start && npm run db:test`.** Expected: FAIL (tables missing).
- [ ] **Step 3: Write the migration.**
- [ ] **Step 4: Run `npm run db:reset && npm run db:test`.** Expected: 9/9 pass. Then run `npm run db:types`.
- [ ] **Step 5: Commit** `feat(db): core schema, roles, workspaces, audit log, security rules`

---

### Task 6: Master data schema

**Files:**
- Create: `supabase/migrations/20261208000002_master_data.sql`, `supabase/tests/master_data.test.sql`

**Interfaces:**
- Produces (every table has `id uuid pk default gen_random_uuid()`, `workspace`, `created_at`):
  - `sites(code text, name text, country text, unique(workspace, code))`
  - `customers(code text, name text, importance smallint check 1–5 default 3, contact_email text, unique(workspace, code))`
  - `products(sku text, description text, unit text, unique(workspace, sku))`. `sku` is kept as text exactly as imported.
  - `orders(order_ref text, customer_id uuid references customers, destination text, consignee text, currency char(3), due_date date, late_penalty bool default false, unique(workspace, order_ref))`
  - `order_lines(order_id uuid references orders on delete cascade, line_no int, sku text, description text, quantity numeric(12,3) check > 0, unit text, unit_price numeric(12,4), unique(order_id, line_no))`
  - `app.import_master_data(kind text, rows jsonb) returns jsonb`. `kind` is one of `products|customers|orders`. Upserts all rows in one transaction, returns `{inserted, updated}`, and is allowed for `admin` only. For `orders`, rows are order lines grouped by `order_ref`, the order's lines are replaced, and an unknown customer code raises an error naming the row.
  - Security rules: select for active users in the same workspace. Insert, update and delete only through `import_master_data` or `admin`.

- [ ] **Step 1: Write failing pgTAP tests.** Admin imports 2 products, then re-imports 1 changed product, giving `{inserted:0, updated:1}`. Shipping staff calling `import_master_data` gets 42501. An order with an unknown customer code raises and nothing is written. SKU `00123` is stored as `00123`. A demo user can't see live products.
- [ ] **Step 2: Run `npm run db:test`.** Expected: the new tests fail.
- [ ] **Step 3: Write the migration.**
- [ ] **Step 4: Run `npm run db:reset && npm run db:test && npm run db:types`.** Expected: all pass.
- [ ] **Step 5: Commit** `feat(db): customers, products, sites, orders with admin import`

---

### Task 7: Demo workspace seed and reset

**Files:**
- Create: `supabase/migrations/20261208000003_demo_reset.sql`, `supabase/tests/demo_reset.test.sql`, `scripts/seed-demo.ts`, `scripts/create-admin.ts`, `.env.example`
- Modify: `package.json` (scripts `seed:demo` = `tsx scripts/seed-demo.ts`, `create:admin`; dev dependency `tsx`)

**Interfaces:**
- Produces:
  - `app.reset_demo_workspace() returns void`. Callable only by active demo-workspace users. It takes `pg_advisory_xact_lock(hashtext('demo_reset'))`, deletes demo `audit_log` rows (the reset function bypasses the immutable trigger with `set local app.allow_demo_reset = 'on'`, which the trigger checks, and only for `workspace = 'demo'`), deletes demo notifications, reads and master data, then re-inserts the seed. The seed is the prototype's `initialAudit`, `initialNotices`, customer "Customer A", products `DT-OAK-180, CH-OAK-45, BN-OAK-120`, order `SO-1024` (120 × DT-OAK-180 @ 450 USD to Gothenburg), and sites `VN`, `MY`. Seed timestamps use `2026-11-18 HH:MM +08`.
  - `scripts/seed-demo.ts`: uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the environment. Creates or updates the 5 demo auth users (password `demo1234`, email confirmed) and their `profiles` (workspace `demo`, roles and display names per Global Constraints, `display_name` = persona name), then calls `reset_demo_workspace` as Grace. It's idempotent.
  - `scripts/create-admin.ts <email> <name>`: creates a live-workspace admin with a random password, printed once.
  - `.env.example`: `VITE_SUPABASE_URL=`, `VITE_SUPABASE_ANON_KEY=`, `VITE_SHOW_DEMO_ACCOUNTS=true`, `SUPABASE_URL=`, `SUPABASE_SERVICE_ROLE_KEY=`

- [ ] **Step 1: Write failing pgTAP tests.** After `reset_demo_workspace()` is called twice in a row as a demo user, there are exactly 2 seed audit rows and 3 seed notifications (Review Focus 5). A live admin calling it gets 42501. Live rows are untouched by a demo reset.
- [ ] **Step 2: Run `npm run db:test`.** Expected: FAIL.
- [ ] **Step 3: Implement the migration and both scripts.**
- [ ] **Step 4: Run `npm run db:reset && npm run db:test`, then `npm run seed:demo` twice.** Expected: tests pass. After the second run, the Supabase Auth admin list shows exactly 5 demo users, with no duplicates.
- [ ] **Step 5: Commit** `feat(db): demo workspace seed, reset and admin script`

---

### Task 8: Supabase client, auth and preferences

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/time.ts`, `src/auth/AuthProvider.tsx`, `src/auth/LoginPage.tsx`, `src/prefs/PreferencesProvider.tsx`
- Test: `src/auth/auth.test.tsx`, `src/lib/time.test.ts`, `src/prefs/prefs.test.tsx`

**Interfaces:**
- Consumes: `profiles` (Task 5), `translate` and `I18nProvider` (Task 3), the UI kit (Task 4).
- Produces:
  - `supabase` client (typed with `Database`)
  - `formatSgt(d: Date | string): string` gives `"18 Nov 2026 · 09:10 SGT"`
  - `type Profile = Database["public"]["Tables"]["profiles"]["Row"]`
  - `useAuth(): { status: "loading" | "signedOut" | "signedIn" | "disabled"; profile: Profile | null; signIn(email, password): Promise<{ error?: "invalid" | "disabled" }>; signOut(): Promise<void> }`. `signOut` and `signIn` write `Signed out` and `Signed in` audit rows through `app.log('Account', email, ...)`.
  - `usePreferences(): { lang, theme, textSize, notifyActivity, notifyPlanning, weeklyEmail, update(patch): Promise<void> }`. It applies `.dark` and the `--text-scale` CSS variable on `<html>`, and saves to `profiles`. While signed out it uses `localStorage` (the login page language switch).
  - `LoginPage`: the prototype's login look (`App.tsx:7785`). Email and password, show/hide, validation messages ("Enter your work email.", "Enter a valid email.", "Enter your password.", "Email or password is incorrect."). The demo account list (clicking one fills the email) shows only when `VITE_SHOW_DEMO_ACCOUNTS === "true"`. A language switch is in the corner. After signing in it goes to `?next=` or `/`.

- [ ] **Step 1: Write failing tests** (with a mocked supabase client):
  - `formatSgt("2026-11-18T01:10:00Z") === "18 Nov 2026 · 09:10 SGT"`
  - Login with an empty email shows "Enter your work email."; a bad format shows "Enter a valid email."; auth returning invalid credentials shows "Email or password is incorrect."
  - **Review Focus 1:** when the auth state changes to `SIGNED_OUT` while on `/planning/stock`, the app navigates to `/login?next=%2Fplanning%2Fstock`, and a successful sign-in returns there.
  - **Review Focus 2:** a profile with `disabled: true` gives `status === "disabled"`, and the screen reads "Your account is disabled. Contact your administrator."
  - Preferences: `update({ textSize: "large" })` sets `--text-scale: 1.15` on `<html>` and calls `profiles.update`.
- [ ] **Step 2: Run `npx vitest run src/auth src/lib src/prefs`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(auth): Supabase auth, login page, saved preferences`

---

### Task 9: Routes, access control and the app shell

**Files:**
- Create: `src/app/access.ts`, `src/app/routes.tsx`, `src/app/AppShell.tsx`, `src/app/LockedView.tsx`
- Modify: `src/main.tsx`
- Test: `src/app/access.test.ts`, `src/app/routes.test.tsx`

**Interfaces:**
- Consumes: `useAuth` and `usePreferences` (Task 8), `useT` (Task 3).
- Produces:
  - `type View`: the prototype's 27 views (`App.tsx:3`), plus `"import"`.
  - `viewPaths: Record<View, string>`: dashboard `/`, documents `/shipments`, upload `/shipments/upload`, extraction `/shipments/extraction`, crosscheck `/crosscheck`, crosscheck-detail `/crosscheck/:issueId`, approvals `/approvals`, approval-detail `/approvals/:orderRef`, notifications `/notifications`, audit `/audit`, settings `/settings`, stock `/planning/stock`, requirements `/planning/requirements`, requirement-detail `/planning/requirements/:orderRef`, shortages `/planning/shortages`, priorities `/planning/priorities`, purchases `/planning/purchases`, purchase-detail `/planning/purchases/:materialId`, usage `/planning/usage`, wastage `/planning/wastage`, wastage-review `/planning/wastage/review`, requisitions `/planning/requisitions`, requisition-detail `/planning/requisitions/:requisitionId`, readiness `/planning/readiness`, report `/planning/report`, import `/admin/import`.
  - `pathFor(view: View, params?: Record<string, string>): string`
  - `viewsForRole: Record<AppRole, View[]>`: the prototype's `roleViews` (`App.tsx:192`), keyed by role (Grace→shipping_staff and so on). `admin` gets `dashboard, notifications, settings, audit, import`.
  - `personaForRole: Record<Exclude<AppRole,"admin">, "Grace" | "Mr Lim" | "Minh" | "Mai" | "Lan">`
  - `preferredRoleForView: Partial<Record<View, AppRole>>` (from `App.tsx:250`)
  - `canAccess(role: AppRole, view: View): boolean`
  - `<RequireAuth>` (sends signed-out users to `/login?next=`) and `<RequireView view>` (renders `LockedView` when access is denied).
  - `AppShell`: the prototype's sidebar groups and labels (`App.tsx:2700-2760`). Locked items show the lock icon and a tooltip from `accessTooltip`. The top bar has text size, language, notifications bell with unread count (Task 10), and the user menu. Below 1024 px width, the sidebar becomes a drawer opened by a menu button (`aria-label="Open menu"`).
  - `LockedView`: the prototype's AccessDenied text naming the required role. For `approval-detail` as shipping_staff, it shows the prototype's "You can't approve your own check" message.

- [ ] **Step 1: Write failing tests**
  - `canAccess` matches the prototype table for all 5 roles × 27 views (build the expected table from a literal copy of `roleViews`).
  - `pathFor("crosscheck-detail", { issueId: "qty" }) === "/crosscheck/qty"`
  - **Review Focus 3:** rendering `/approvals` as `planner` shows the lock screen containing "Shipping head", and `window.location` stays at `/approvals` (no redirect loop).
  - As `shipping_staff`, `/approvals/SO-1024` shows "You can't approve your own check".
  - At a 390 px viewport, the sidebar is hidden and "Open menu" shows it.
- [ ] **Step 2: Run `npx vitest run src/app`.** Expected: FAIL.
- [ ] **Step 3: Implement.** In `main.tsx`, the order of providers is QueryClientProvider → AuthProvider → PreferencesProvider → I18nProvider(lang from prefs) → RouterProvider.
- [ ] **Step 4: Run the tests and `npx tsc --noEmit`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(app): routes, role access, responsive shell`

---

### Task 10: Audit log, notifications and settings on the database

**Files:**
- Create: `src/features/audit/{api.ts,AuditPage.tsx}`, `src/features/notifications/{api.ts,NotificationsPage.tsx,useUnreadCount.ts}`, `src/features/settings/SettingsPage.tsx`
- Test: `src/features/audit/audit.test.tsx`, `src/features/notifications/notifications.test.tsx`, `src/features/settings/settings.test.tsx`

**Interfaces:**
- Consumes: `audit_log`, `notifications`, `notification_reads`, `app.log` (Task 5), `usePreferences` (Task 8), `pathFor` (Task 9).
- Produces:
  - `logAction(e: { feature: string; object: string; action: string; original?: string; effective?: string; reason?: string; view: View }): Promise<void>`. Calls the `app.log` remote procedure.
  - `useAuditLog(filter: { object?: string }): UseQueryResult<AuditRow[]>`
  - `notify(n: { source: string; object: string; issue: string; view: View; recipientRole?: AppRole }): Promise<void>`
  - `useNotifications()` and `useUnreadCount()`. Both subscribe to live updates on `notifications` (insert) and `notification_reads` for the current user. `markRead(id)` and `markAllRead()`.
  - `AuditPage`: the prototype's columns (actor, role, feature, item, action, time, original → effective, reason), item filter chips (`?object=SO-1024`), newest first, and each row links to `pathFor(row.view)`. All text goes through `t()`.
  - `NotificationsPage`: the prototype layout. Unread styling, "Mark all read", and clicking a row marks it read and navigates.
  - `SettingsPage`: language, theme, text size (4 options with percentages) and the notification switches (activity, planning, weekly email). Changes save immediately, with a toast reading "Settings saved".

- [ ] **Step 1: Write failing tests** (mocked supabase): the audit list is ordered newest first and filtering by object `SO-1024` hides others. The unread count drops from 2 to 1 after `markRead`. Choosing "Tiếng Việt" in Settings calls `update({ lang: "vi" })`, and the page heading becomes "Cài đặt".
- [ ] **Step 2: Run `npx vitest run src/features/audit src/features/notifications src/features/settings`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: audit log, live notifications and settings on the database`

---

### Task 11: DemoStore and moving the prototype screens

**Files:**
- Create: `src/features/demo/data.ts` (the prototype constants from `App.tsx:144-995`, excluding dictionaries and UI), `src/features/demo/DemoStore.tsx`, `src/features/demo/DemoControls.tsx`, `src/features/demo/ModalView.tsx`, `src/features/dashboard/DashboardPage.tsx`, one file per moved screen: `src/features/documents/{DocumentsPage,UploadPage,ExtractionPage}.tsx`, `src/features/crosscheck/{CrosscheckQueuePage,CrosscheckDetailPage}.tsx`, `src/features/approvals/{ApprovalsPage,ApprovalDetailPage}.tsx`, `src/features/planning/{StockPage,RequirementsPage,RequirementDetailPage,ShortagesPage,PrioritiesPage,PurchasesPage,PurchaseDetailPage,UsagePage,WastagePage,WastageReviewPage,RequisitionsPage,RequisitionDetailPage,ReadinessPage,ReportPage}.tsx`, `src/features/shared/PageHeader.tsx`
- Delete: `src/App.tsx`
- Test: `src/features/demo/DemoStore.test.tsx`

**Interfaces:**
- Consumes: domain modules (Tasks 1–2), `useAuth`, `usePreferences`, `useT`, `useAutoTranslate`, `logAction`, `notify`, `pathFor`, `personaForRole`, UI kit.
- Produces:
  - `DemoStoreProvider` and `useDemo(): DemoStore`. `DemoStore` is the object returned from the body of the prototype's `App()` (state, derived values and handlers, `App.tsx:1865-2868`), with these changes:
    - `role` comes from `personaForRole[profile.role]`, and there's no role switching.
    - `lang`, `theme` and `textSize` come from `usePreferences`.
    - `navigate(view)` calls the router with `pathFor(view, currentSelection)`.
    - `log(...)` and `notify(...)` call `logAction` and `notify` (Task 10), keeping the local list updates as well for instant feedback.
    - The inline calculations are replaced by calls to `src/domain/planning.ts`, `priorities.ts`, `dates.ts`, `sku.ts` and `clarification.ts`.
    - `resetDemo()` also calls `app.reset_demo_workspace`.
  - Each page component is the prototype's view function moved unchanged, wrapped as `export function XPage() { const d = useDemo(); … }`. Pages with a route parameter sync it into the store on mount (for example `CrosscheckDetailPage` reads `:issueId` and calls `d.setIssueId`).
  - Each moved page's root element gets a ref passed to `useAutoTranslate(ref, lang)`.
  - In the **live** workspace, the feature routes render `<Empty title={t("Not set up yet")} body={t("This area is connected to live data in the next release.")} />` instead of the demo pages. `DemoStoreProvider` mounts only for demo-workspace users.

- [ ] **Step 1: Write failing tests:** for a demo planner, `useDemo().gap === 98` with baseline state. After `applyScenario("Baseline • 20% approved")`, `gap === 120`. `navigate("crosscheck-detail")` with `issueId` `"destination"` routes to `/crosscheck/destination`. `log()` calls `app.log` once.
- [ ] **Step 2: Run `npx vitest run src/features/demo`.** Expected: FAIL.
- [ ] **Step 3: Create `data.ts` and `DemoStore.tsx`.** Move the code, then replace the inline maths with domain calls.
- [ ] **Step 4: Move the screens into page files** one feature folder at a time, running `npx tsc --noEmit` after each folder.
- [ ] **Step 5: Wire the routes** (Task 9 table) to the page components and delete `App.tsx`.
- [ ] **Step 6: Run `npx vitest run && npx tsc --noEmit && npm run build`.** Expected: all pass, and the build succeeds.
- [ ] **Step 7: Commit** `refactor: split prototype into feature pages on DemoStore`

---

### Task 12: Admin data import

**Files:**
- Create: `src/domain/import.ts`, `src/features/admin/{api.ts,ImportPage.tsx}`
- Modify: `package.json` (dependencies `papaparse`, `read-excel-file`, and `@types/papaparse` as a dev dependency)
- Test: `src/domain/import.test.ts`, `src/features/admin/import.test.tsx`

**Interfaces:**
- Consumes: `app.import_master_data` (Task 6).
- Produces:
  - `type ImportKind = "products" | "customers" | "orders"`
  - `importFields: Record<ImportKind, { key: string; label: string; required: boolean; type: "text" | "number" | "date" | "bool" }[]>`. Products: sku*, description*, unit*. Customers: code*, name*, importance, contact_email. Orders (one row per line): order_ref*, customer_code*, sku*, quantity*, unit*, unit_price, currency*, destination*, consignee, due_date, late_penalty, line_no.
  - `parseCsv(text: string): string[][]` strips the byte-order mark and uses papaparse with `skipEmptyLines: true`.
  - `parseXlsx(file: File): Promise<string[][]>` uses read-excel-file and turns every cell into text, keeping leading zeros.
  - `guessMapping(headers: string[], kind: ImportKind): Record<string, number | null>` matches case- and space-insensitively, with aliases (`qty`→quantity, `item no.`/`no.`→sku, `sell-to customer no.`→customer_code).
  - `validateRows(kind, rows: string[][], mapping): { valid: Record<string, string | number | boolean | null>[]; errors: { row: number; field: string; message: string }[] }`. Numbers accept `1,200` and `1 200`. Dates accept `DD/MM/YYYY` and `YYYY-MM-DD`. Booleans accept `yes/no/true/false/1/0`.
  - `ImportPage` (admin only): choose the kind, then upload `.csv` or `.xlsx`, adjust the column mapping, preview the first 20 rows with per-cell errors, then import (disabled while errors remain). A result toast shows "{inserted} added, {updated} updated", and an audit row is written.

- [ ] **Step 1: Write failing tests (Review Focus 4):**

```ts
it("strips BOM and keeps diacritics", () =>
  expect(parseCsv("﻿sku,description\nDT-01,Bàn ăn gỗ sồi")).toEqual([["sku", "description"], ["DT-01", "Bàn ăn gỗ sồi"]]));
it("keeps leading zeros and parses thousands", () => {
  const { valid, errors } = validateRows("orders", [["00123", "1,200"]], /* mapping sku→0, quantity→1 + other required */);
  expect(valid[0].sku).toBe("00123");
  expect(valid[0].quantity).toBe(1200);
});
it("reports missing required fields by row", () =>
  expect(validateRows("products", [["", "Desc", "pcs"]], { sku: 0, description: 1, unit: 2 }).errors[0]).toEqual({ row: 1, field: "sku", message: "Required" }));
it("guesses NAV export headers", () =>
  expect(guessMapping(["No.", "Description", "Qty"], "orders")).toMatchObject({ sku: 0, quantity: 2 }));
```

- [ ] **Step 2: Run `npx vitest run src/domain/import.test.ts src/features/admin`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): spreadsheet import with column mapping`

---

### Task 13: End-to-end tests, CI and setup guide

**Files:**
- Create: `playwright.config.ts` (`baseURL http://localhost:5173`, `webServer: npm run dev`, chromium only, `trace: "off"`), `e2e/auth.spec.ts`, `e2e/access.spec.ts`, `e2e/demo-parity.spec.ts`, `e2e/settings.spec.ts`, `.github/workflows/ci.yml`
- Modify: `package.json` (`@playwright/test@1.63.0`, script `e2e`), `README.md`

**Interfaces:**
- Consumes: everything above, plus a running local Supabase that has been seeded (`npm run db:reset && npm run seed:demo`).

- [ ] **Step 1: Write the e2e specs**
  - `auth.spec`: each demo account signs in with `demo1234` and sees its own name in the top bar. A wrong password shows "Email or password is incorrect.". Signing out returns to `/login`.
  - `access.spec`: for each role, every view in `viewsForRole` loads without console errors. Two views outside the role show the lock screen. The browser Back button returns to the previous screen.
  - `demo-parity.spec`: as Minh, the requirement detail shows gap 98. Applying the "Baseline • 20% approved" scenario in Demo controls shows 120. Resetting restores 98. As Grace, the cross-check list shows 3 issues for SO-1024.
  - `settings.spec`: switching to Vietnamese and dark mode survives a reload. At a 390 px viewport the menu drawer works.
- [ ] **Step 2: Run `npm run e2e`.** Expected: all pass. Fix any failures in the task that owns the code.
- [ ] **Step 3: Write `ci.yml`.** On push and pull request: `npm ci`, `npx tsc --noEmit`, `npm test`, `npx supabase start -x studio,imgproxy,vector,logflare,supavisor`, `npx supabase test db`, `npm run seed:demo` (environment from `supabase status -o env`), `npx playwright install chromium`, `npm run e2e`.
- [ ] **Step 4: Update `README.md`.** Cover local setup (Docker, `db:start`, `db:reset`, `seed:demo`, `.env.local` from `supabase status`). Cover hosted setup: create a Supabase project in the Singapore region, `supabase link`, `supabase db push`, `seed:demo` against the hosted project, `create:admin`, and deploying the static build with the two `VITE_` variables. Add the role and screen table.
- [ ] **Step 5: Run the full check:** `npx tsc --noEmit && npm test && npm run db:test && npm run e2e && npm run build`. Expected: all green.
- [ ] **Step 6: Commit** `test: end-to-end suite, CI and setup guide`

---

## After this plan

Phase 2 (6B for real, with 14.1 features), phase 3 (6C for real, with 14.2 features) and phase 4 (pilot readiness, with the weekly email) each get their own plan, written when this one is finished, so each uses what was actually built. The AI budget limit (14.3) is built in phase 2 together with `ai_calls`. Its setting, `app_settings.monthly_ai_budget_sgd`, is created here.
