# Phase 1: carry-over into the Phase 2 plan

Phase 1 (foundation) is complete on `claude/quirky-shannon-yfoqyn`. CI is green at b70126d:
- unit tests: 212
- pgTAP: 149, on both a reset and a seeded database
- e2e: 24
- build and types-drift: passing

This file keeps the decisions made during execution and the items left open, so the Phase 2 plan can start from them.

## Decisions made during Phase 1 (rulings)

| # | Decision | Cost if wrong |
|---|----------|---------------|
| R1 | Upgrade vite if vitest 5 needs it. Not needed in the end. | One dependency bump |
| R2 | Task 4 updated the css import in `main.tsx`. | Trivial |
| R3 | Use the generated `supabase/config.jsonc`, with sign-ups disabled locally. | None |
| R4 | The helper is called `app.current_app_role()` to avoid the SQL keyword. | Rename |
| R5 | Helpers live in schema `app`. Browser-callable RPCs live in `public`: `log_action`, `import_master_data`, `reset_demo_workspace`, `unread_notification_count`, `mark_all_notifications_read`. | None |
| R6 | A disabled user can still read their own profile, so the app can show "Account disabled". | Low |
| R7 | Seed notifications are broadcast. One is pre-read, so the demo unread count is 2. | Low |
| R8 | Drawer behaviour at 390 px is tested in e2e. jsdom has no layout. | None |
| R9 | 25 prototype views plus "import". | None |
| R10 | The session-mandated Co-Authored-By trailer is kept. | Trailer edit |
| R11–R13 | Sequencing of auth, routing and placeholder pages across Tasks 8–11. | None |
| R14 | The sidebar hides views the role can't open, as the prototype did. Direct URLs show the lock screen. | Re-show locked items |
| R15 | Audit, notifications and settings use the database-backed pages, not the prototype's. Live users see "Not set up yet" on demo screens. | Re-route one page |
| R16 | Priorities keep the prototype's inline score, shown with 1 decimal. Reconcile with `priorityScore` in Phase 3. | Two formulas until Phase 3 |
| R17 | Loading a scenario is in-memory only. Only "Reset sample data" clears the shared demo history. | Scenario loads don't restore database history |
| R18 | The lock screen names the role. Demo users see "Sign in as {role}"; live users see "This page is for {role}". | One string |
| R19 | Reset restores the currently selected preset, as the prototype did. | One line |
| R20 | The import page has a number-format choice: "1,200.50" (default) or "1.200,50". The preview shows parsed values. | One extra select |
| R21 | Order lines upsert on (order, line_no). A field absent from the file keeps the stored value; an explicit empty value clears it. | Rework of one function |
| R22 | Unread count and "mark all read" run on the server. Lists page 50 at a time. | Page size |
| R23 | The items in the next section were deliberately left for Phase 2. | Open one phase longer |
| R24 | Fixed the CI-red settings race: overlapping preference saves, the auth load/recheck guard, and pgTAP timing headroom. | One commit |

## Open items for the Phase 2 plan

### Decide at the start of Phase 2
- **Demo vs real 6B (from R17).** In the demo workspace, real 6B on the database would make scenario loads affect every user of the shared demo accounts, and the hosted demo password is public. The options are per-user demo sandboxes, or accepting the shared state and labelling it. Otherwise demo 6B stays on DemoStore and never runs the real code path.
- **Browser error logging (spec §11).** Make it the first Phase 2 task.
- **Live pilot accounts.** Add a `create:user <email> <name> <role>` script. Koda staff need live non-admin accounts before 6B goes live (end of week 4).

### Build with the Phase 2 code that uses it
- **Audit trust.** Write audit rows for 6B state changes from triggers or security-definer RPCs, and keep `log_action` for UI-only events. Make the import's audit row atomic inside `import_master_data`.
- **Notification switches.** `notify_activity` and `notify_planning` must actually filter the list and the bell.
- **Extraction dates.** `isValidExtractionDate` should normalise to the Singapore calendar day.
- **Demo reset coverage.** `reset_demo_workspace` must also clear and reseed the new demo tables (shipments, documents) and demo Storage objects. Storage policies need the same workspace and `is_active` checks.
- **Role tables.** Add a test that keeps the TypeScript `viewsForRole` and the SQL role policies in step.
- **Order lines without `line_no`.** Matching is by position, so removing a middle row re-points later line ids to different SKUs. Once `shipment_lines` reference `order_lines`, either forbid SKU changes on referenced lines or require `line_no`.
- **Required fields.** The client requires currency and destination on orders; the server doesn't. Align them.

### Smaller items (fix when touching the code)
- **Import:**
  - Two concurrent imports that create the same new order or line fail with 23505 instead of merging. Fix with `pg_advisory_xact_lock` per workspace, or `on conflict` on the insert.
  - XLSX text-typed numbers such as "1.200" are read under the default format (as 1.2). Apply the number-format choice to text cells, or reject ambiguous values.
  - The format warning doesn't name the affected cells.
  - Formats such as `0000;-0000` and `"SKU-"0000` are not padded.
  - Two fields can be mapped to one column.
  - Edge files are untested.
- **`log_action`:** its parameter order changed in 20261209000002. Always call it with named arguments.
- **Audit search:** a literal `*` acts as a wildcard. Safe, but it can surprise users.
- **Auth:** the stale-read drop in `applyFetched` should also check `p.id === current.id`.
- **Hosted setup:** after the first `supabase db push`, confirm the object owner is postgres:
  ```sql
  select distinct pg_get_userbyid(relowner)
  from pg_class
  where relnamespace = 'public'::regnamespace;
  ```
- **Polish (spec 14.3):**
  - Drawer and menu focus management and arrow keys.
  - Modal Escape handling and its tests.
  - Skeleton aria-live noise.
- **Phase 3 split:** DemoStore (about 1,000 lines) and ModalView (about 1,100 lines) mirror the prototype one-to-one, and the shell re-renders on every store change. Split them when the screens move to the database.
- **Small leftovers:**
  - The unused local `notices` list in DemoStore.
  - Two realtime channels: the bell and the notifications page.
  - Channel arguments are untested.
  - `rowPath` puts the object into every route parameter. Redesign it with real ids.
