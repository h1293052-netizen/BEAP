# KodaFlow: rebuild of the prototype as a real system (design)

Date: 2026-12-08
Status: draft, waiting for approval

## 1. Why we're building it

Koda Ltd is a B2B furniture contract manufacturer. It's headquartered in Singapore, its main factory is in Vietnam, and it has another in Malaysia. The NYP project team (6B and 6C) is building a proof of concept for Koda. Today's prototype (`src/App.tsx`) shows the flow, but all of it is fake: fixed numbers, made-up AI confidence scores, no shared data, and nothing kept after a page refresh.

Koda will judge the result on **hours saved compared with what the AI costs to run**, and on whether it beats **File AI**. Koda turned File AI down because of its minimum-volume package. Approach (b) has been chosen: Koda staff log in and use the system on their own documents for a few weeks. So the rebuild has to:

- really read documents with AI (English and Vietnamese, typed and partly handwritten), with no minimum volume;
- check documents against each other with rules staff can trust, flag mismatches, and point staff to the spot. A person always makes the final call;
- measure, per document, both the AI cost and the human time spent, so "X hours saved for S$Y" can be shown with real evidence;
- give 6C a shared, live material count and wastage figures learned from real usage history, instead of a fixed rate;
- keep every feature the prototype has (section 6).

## 2. Goals, non-goals, anti-goals

**Goals**
- A hosted, secure system that Koda staff in Singapore and Vietnam can use for a pilot of several weeks.
- Every feature in the prototype, working on real data (parity list, section 6).
- Real AI extraction, with cost recorded per document.
- Deterministic cross-check rules with clear evidence.
- Live shared stock counts and per-material wastage rates.
- Hours-saved vs AI-cost reporting built from measured data.
- English and Vietnamese throughout, light and dark themes, and text size settings.

**Non-goals**
- Connecting to the ERP (Dynamics NAV 2013). Orders and master data come in by spreadsheet import or by hand. If the pilot goes well, integration becomes a separate paid project.
- Multiple companies, sign-up or billing. There is one company: Koda.
- Fully automatic decisions. AI suggests and people decide.
- Native mobile apps. The responsive web app is used on phones for stock counts and slip photos.

**Anti-goals (a failure even if everything technically works)**
- AI cost per document so high that the saving disappears, or a cost Koda can't see.
- A silent AI mistake: a wrong value that is accepted without a person seeing a confidence flag.
- Something that needs a developer on call to keep running. Caroline asked who maintains it.
- Losing any prototype feature or flow.
- Approvals crossing departments. Shipping approvals stay with the shipping head, and planning approvals stay with the planning supervisor.

## 3. Constraints

- **Departments.** Shipping and Planning/Warehouse are separate. Each approval goes to the department head.
- **Languages.** Customer documents are in English. Factory and subcontractor documents are in Vietnamese. Floor slips are handwritten in the worker's own language.
- **File types.** PDF (each customer uses its own template), Excel invoices (built by hand per customer), and photos or scans. The prototype limits uploads to `.pdf .xlsx .xls .jpg .jpeg .png` and 10 MB.
- **Floor workers have no computers.** Slips stay on paper, and staff photograph them.
- **Data location.** Data is stored in the Singapore region. Singapore's personal data law (PDPA) applies to staff names and customer contacts. Anthropic API data is not used for training.
- **Volume is unknown.** Caroline couldn't estimate monthly documents, so cost has to grow with use and have no minimum.
- **Budget.** Hosting and AI must run at or near free-tier or low cost at pilot volume.

## 4. Approaches considered

1. **React + Supabase (managed Postgres, logins, file storage, live updates, server functions) + Claude API.** Chosen. It has the least to maintain, live updates come built in for 6C, it runs in the Singapore region, and it's standard Postgres underneath, so it can be moved later.
2. React + our own Node.js server + Postgres on a rented server. More control, but logins, file storage, live updates, patching and backups would all be ours to build and run. Rejected because of the maintenance burden.
3. Next.js + a hosted Postgres database + a login library. One codebase, but live updates and file storage still need extra services, and the prototype would need restructuring. Rejected.

The user picked approach 1.

## 5. Architecture

```
Browser (React SPA, Vite, TypeScript)
  ├─ Supabase Auth      (email + password; staff accounts made by admin)
  ├─ Postgres via supabase-js, protected by Row Level Security
  ├─ Supabase Realtime  (stock, requisitions, notifications, approvals)
  ├─ Supabase Storage   (private bucket; signed URLs for viewing documents)
  └─ Edge Functions (Deno)
        ├─ extract-document  → Claude API (vision/PDF), records cost + tokens
        ├─ run-crosscheck    → deterministic rules in TypeScript (shared with frontend tests)
        └─ admin-users       → invite / disable staff (service role)
Static hosting for the SPA (my call: Vercel or Cloudflare Pages; either works)
Supabase project region: ap-southeast-1 (Singapore)
```

**Frontend.** React 19, TypeScript (strict mode), Vite, React Router (a real address for every screen, so Back works and links can be shared), TanStack Query for loading server data, and Tailwind 4 plus the prototype's CSS tokens.

Code is split by feature: `features/documents`, `features/crosscheck`, `features/approvals`, `features/planning/*`, `features/audit`, `features/settings`, plus shared `ui/` components (Badge, Button, Card, Field, Empty, Icon, Modal, Toast) taken from the prototype.

The look and the flows match the prototype's screens. Polishing the interface is allowed, but removing anything is not.

**Translation.** Replace the prototype's trick of rewriting text on screen. Instead, use proper translation files (`en.json` and `vi.json`, with a small `t()` helper or `react-i18next`, builder's choice). Bring across every existing Vietnamese string. Document content is never translated in place. Instead, there is a "Show translation" switch, as with the delivery note today.

**Business logic** (calculations, cross-check rules, SKU near-miss detection, date validation) lives in pure TypeScript modules in `src/domain/`, with unit tests. The Edge Functions import the same modules, so the browser and the server give identical results.

## 6. Feature parity: every prototype feature, now on real data

| Prototype feature | Real version |
| --- | --- |
| Sign-in with 5 demo accounts | Real accounts (Supabase Auth). Roles: `shipping_staff`, `shipping_head`, `planner`, `planning_supervisor`, `warehouse`, plus a new `admin` who manages users. The 5 demo accounts remain in the Demo workspace (section 9). |
| Screens allowed per role (`roleViews`); a locked screen explains which role it needs | Same table, enforced by the router **and** by database security rules. The lock tooltip stays. |
| Dashboard: feature cards, KPI tiles, planning priorities, recent activity | Same layout. Tiles are calculated from data. "Hours saved vs AI cost" becomes a real measured figure (section 8). |
| Shipments & Documents list: search and filter | Shipments table (order ref, customer, documents, status) with search and filter. |
| Upload: drag and drop, type check, 10 MB limit, duplicate detection, unreadable scan, file type detection, "reading" progress | Files go to Storage. Duplicates are caught by SHA-256 hash. AI suggests the document type, and staff can change it. Progress comes from the extraction job's status, updated live. |
| Extraction review: fields with confidence, review reason, edit with a reason, confirm, original text vs translation, required fields block the next step | Fields come from Claude with a confidence score and the quoted source text. Edits keep the original value, the new value, the reason, who changed it and when. Required fields must be confirmed before cross-check. |
| Date validation (DD/MM/YYYY, a real date, within ±1 year) | Same rule, measured from today instead of the fixed demo date. |
| Cross-check: issues list, detail, near-miss SKU (two digits swapped, one digit off), product-code list | Rule engine (section 7.3) comparing documents with the order record and the Koda product list. |
| Resolve: correct / accept / ask (clarification email draft to the right recipient) | Same three paths. The clarification draft is pre-filled. "Send" opens the user's own email app (mailto), records it as sent, and waits for a reply. (My call: we don't send email from the server during the pilot.) |
| Shipment ready only when all documents present, extraction confirmed, issues resolved, and no clarifications open | Same gate, calculated in the database. |
| Approvals (shipping head): review → pending → approved / returned / cancelled, with a decision note; "return document" | Same states, stored with a full history. Only the shipping head can approve shipping items. |
| Notifications: unread count, link to the item, preferences | Notifications table plus live updates. Preferences are saved per user. |
| Audit log: actor, role, feature, item, action, time, original → effective value, reason; filter by item | An audit log that can only be added to, never edited, written by database triggers and server functions. Same filters. |
| Settings: language, theme, text size (90 / 100 / 115 / 130 %), activity and planning notification switches | Saved per user in `profiles`. |
| Stock: on hand, reserved, available, last counted by and when, recount with a reason, stale warning | Stock table with live updates. A count can be entered on a phone. "Stale" means older than a set limit (default 3 days). |
| Material requirements and detail | Gross need = round up(BOM quantity × work-order quantity ÷ (1 − approved wastage rate)). Gap = max(0, gross − available − confirmed supply). Shows which wastage-rate version was used. |
| Shortages: current gaps / all requirements / stale inputs | Same three views. |
| Production priorities: weighted score (customer, penalty, due date; weights add up to 100), reason, change logged | Same formula. Scores come from customer importance (set per customer), the penalty flag, and days to due date. Changing a weight needs a reason, which is logged. |
| Purchase suggestions: quantity limited to the gap, lead time, order-by date; draft → pending → sent to supplier → confirmed / returned | Same states. Order-by date = need date − the material's lead time. Confirmed purchases count as supply. |
| Production usage: issued vs produced per lot | `usage_records` per work order and lot, entered by staff. |
| Wastage rates: suggested from usage, manual change, supervisor approval, versions, recalculate requirements | Suggested rate = (issued − produced) ÷ issued, over the recent records for that material. The supervisor approves a new version, and approving it re-runs requirements. Covers the "moving target" problem raised on the call. |
| Wastage review and wastage report (supervisor) | Same screens, with a per-lot total for sustainability reporting. |
| Material requisitions: draft, issue, scan handwritten slips (AI, confidence, unreadable), combine slips per material | Slip photo → Claude extraction (work order, material, quantity, confidence). Unreadable slips go to a person. Requisitions combine slips per material. Issuing one reduces stock, live. |
| Production readiness what-if (leftover material, capacity hours, minimum order quantity) | Same checks, with the inputs (hours per unit, daily capacity, MOQ) stored per product or material instead of fixed in code. |
| Demo controls: 17 scenarios, reset | Kept in the **Demo workspace** only (section 9). |

## 7. 6B: AI Document Checking in detail

### 7.1 Data

`customers`, `products` (Koda product list, imported from spreadsheet), `orders` + `order_lines` (SKU, quantity, unit, unit price, currency), with destination and consignee on the order, `shipments` + `shipment_lines` (which order lines, and how many of each, this shipment carries; defaults to the whole order, so part-shipments and several orders in one container both work), `documents` (file path, SHA-256 hash, type, language, status, page count), `extracted_fields` for header fields and `extracted_lines` for line items (SKU, description, quantity, unit, unit price, amount, cartons), each with (key, value, original value, confidence 0–1, quoted source text, review reason, confirmed by and when), `issues` (rule, documents involved, observed vs expected value, severity, status, resolution type, evidence note, verified value), `clarifications`, `approvals` + `approval_events`, `ai_calls` (document, model, input and output tokens, cost in USD, time taken), `audit_log`, `notifications`.

**Where order records come from** (no ERP): either (a) import a spreadsheet exported from NAV, or (b) create the order from the customer PO by AI extraction, which staff confirm. The order record is what everything gets checked against.

### 7.2 Extraction

- **Excel files:** read the cells on the server and send them to Claude as text. This is cheapest.
- **PDF files:** sent to Claude directly, since Claude reads PDFs natively.
- **Images:** sent to Claude as images.
- **The answer** comes back as structured output (the tool-use JSON format) with one schema per document type: header fields from the prototype's `documentSamples` plus a **line-items array**, because real invoices and packing lists list many products. The review screen shows line items as a table. Each field has a value, confidence, source quote, and handwritten yes/no.
- **Model choice:** a cheap, fast model by default. If a document is handwritten, or any required field comes back below 0.8 confidence, it's sent to a stronger model once. The exact models and prices are confirmed at planning time.
- **Language:** Vietnamese documents keep their original text, and a translation is stored next to it.
- **Cost:** every Claude call writes a row to `ai_calls`. Cost per document is shown on the document and added up on the dashboard.
- **When AI fails:** if a file can't be read, the document is marked "unreadable, needs manual entry" and the fields stay empty. AI never makes up a value to fill a gap.

### 7.3 Cross-check rules (deterministic, not AI)

These are pure functions in `src/domain/crosscheck.ts`, with unit tests.

- **Order reference** matches across all documents and the order.
- **SKU:** exact match against the order line. Otherwise it's classified as a swap or one digit off (prototype logic), or a look-alike (edit distance ≤ 2 to a product in the product list). The closest product is suggested.
- **Quantity:** matches across commercial invoice, packing list, bill of lading, delivery note and order.
- **Destination and consignee:** match the order, after normalising case and spacing.
- **Cartons:** packing list vs bill of lading, where both have it.
- **Commercial invoice amount** = quantity × unit price, to within 0.01, and the currency matches the order.
- **Required documents** are present for the shipment (commercial invoice, packing list, bill of lading; delivery note if the factory issued one).
- **Dates** are valid and in order.

Before the line rules run, document lines are paired with shipment lines by SKU (exact first, then near-miss), then by position. Lines that can't be paired become "extra line" or "missing line" issues. Quantity and amount rules compare against the **shipment's** lines, not the order total.

Each issue records the document, the field, the observed value, the expected value, a source quote (the "point to where to look" request), and its impact.

### 7.4 Flow

Upload → extract (live progress) → review and confirm fields → cross-check → resolve each issue (correct / accept with evidence / ask for clarification) → submit for approval → shipping head approves or returns. Every step writes to the audit log.

## 8. Measuring hours saved vs AI cost

- **AI cost:** the total of `ai_calls.cost_usd` per document, per shipment and per month. It's shown in SGD at a configured exchange rate.
- **Human time:** active time on screen per document and shipment. Timestamps are recorded on review screens, and time stops counting after 2 minutes idle. Time from upload to approval is shown separately.
- **Baseline:** Koda enters its current manual minutes per document type, and the hourly staff cost, in admin settings. This comes from the questions sent through Ms Sun.
- **Dashboard tile and report:** hours saved = baseline − measured; then the cost of that time vs AI cost, per month. The data can be exported to CSV for the File AI comparison in the proposal.

## 9. Live workspace vs Demo workspace

There are two workspaces in one database, separated by a `workspace` column and the security rules:

- **Live:** Koda's real data and staff accounts. There are no scenario switches.
- **Demo:** the prototype's sample data (SO-1024, SO-26041 and so on) and the 5 demo accounts. "Demo controls" with all 17 scenarios and "reset" work here exactly as in the prototype. Each scenario is a sample-data set that is loaded fresh.

This keeps every prototype feature, including the scenarios, without mixing fake data with Koda's.

## 10. 6C: what changes from the prototype

6C is listed in the parity table and built in phase 3. Its data: `materials` (unit, lead time, MOQ), `product_bom` (product → material, quantity per unit), `work_orders` (order, product, quantity, due date, customer, penalty flag), `sites` (Vietnam and Malaysia factories), `stock` per site (on hand, reserved, last counted), `stock_counts`, `usage_records`, `wastage_rate_versions`, `requirements` (a database view), `purchase_suggestions` and their events, `requisitions`, `requisition_slips` (photo plus extracted fields), and `capacity` settings.

Note that 6C may be dropped by Koda. Phase 3 begins only once that is confirmed, and phases 1 and 2 don't depend on it.

## 11. Security and reliability

- Database security rules on every table: each user sees only their workspace, and edits are limited by role as in the parity table. Approval actions are checked on the server.
- The file storage bucket is private, and documents are viewed through signed URLs that expire after 10 minutes.
- The audit log can't be edited or deleted.
- The Claude key exists only in the server-function secrets, never in the browser.
- Supabase's automatic daily backups (or point-in-time restore on a paid plan) cover backups. Database changes are kept in the repo.
- Basic error logging from the browser and server functions.

## 12. Testing

- **Unit tests (Vitest):** all of `src/domain`, covering calculations, cross-check rules, near-miss SKU detection, date validation, priority scores, wastage suggestions and the readiness checks. Test-first.
- **Security-rule tests:** each role can and can't read or write the right tables, using SQL tests against a local Supabase.
- **End-to-end (Playwright):** the main 6B flow on the Demo workspace, plus one test per role confirming its screen list. AI calls are faked in end-to-end tests by a fixture mode in `extract-document`.
- **AI accuracy check:** a small set of anonymised Koda sample documents with the correct answers known, run on demand. It reports accuracy per field and cost per document. This is the evidence for "what AI can and can't do".

## 13. Phases

| Phase | Builds | Done when |
| --- | --- | --- |
| 1. Foundation | New code structure, routes, UI kit, translation files, Supabase setup, logins and roles, security rules, audit log, notifications, settings, Demo workspace with sample data and scenarios, data import (products, customers, orders) | Every prototype screen reachable at its own address with the right role access. Demo workspace behaves like the prototype. |
| 2. 6B for real | Upload, extraction with Claude, review, cross-check engine, resolution, approvals, cost and time measurement, dashboard figures | A real 4-document set goes all the way to approval. Cost and time are recorded. |
| 3. 6C for real (if confirmed) | Materials, BOM, stock with live updates, counts on phone, usage, wastage versions, requirements, shortages, purchases, requisitions with slip scanning, priorities, readiness, report | Same planning flows on real data, and the live count shows up for a second user within 2 seconds. |
| 4. Pilot readiness | Hours-saved report and CSV export, admin user management, AI accuracy check, deployment, short user guide (EN/VI) | Koda staff can be invited and use it unsupervised. |

### Timeline (deadline about 8 weeks out, early February 2027)

The user wants the most attention on 6C and on system-wide features, and to finish early if possible.

| Weeks | Phase |
| --- | --- |
| 1–2 | Phase 1: foundation, plus the system-wide groundwork: AI budget limit, design polish basics, phone layout |
| 3–4 | Phase 2: 6B for real, plus its advanced features (14.1). Koda can start using 6B at the end of week 4. |
| 5–7 | Phase 3: 6C for real, plus its advanced features (14.2). Three weeks, the largest phase. |
| 7–8 | Phase 4: pilot readiness, weekly summary email, then whatever is left of the buffer for changes |

Because of the advanced features, the buffer is now a few days rather than a full week. If Koda drops 6C, weeks 5–7 go to system-wide polish and 6B accuracy.

## 14. Advanced features (chosen by the user)

### 14.1 6B

- **Sort a mixed pile of files.** Uploading many files at once is allowed. After extraction, each document is placed in a shipment using its order reference (with SKU and quantity as a fallback when the reference is missing or unclear). If nothing matches, a new shipment is suggested. Staff see the proposed grouping and can drag documents between shipments before confirming.
- **Show the exact spot.** For PDFs that contain text, the quoted source text is found in the PDF's text layer and highlighted on the page (PDF.js). For scans and photos, Claude is asked for a rough area of the page, which is shown as a highlight box marked "approximate". If neither works, the quote is shown on its own. Opening an issue jumps straight to its highlight.
- **Learn each customer's layout.** Each confirmed correction is saved against the customer and document type (field, wrong value, right value, source quote). The next extraction for that customer gets the latest relevant corrections added to its instructions, up to a set size. The accuracy check (section 12) compares accuracy before and after this is switched on, per customer. This is evidence for the File AI comparison.
- **Keyboard-first review.** Split screen with the document on the left and fields on the right. Enter confirms a field and moves to the next, Shift+Enter goes back, E edits, the up/down arrow keys move between fields, and ] jumps to the next document. A short help panel lists the keys. Confidence is shown as a colour on each field (green high, amber review, red missing or unreadable).

### 14.2 6C

- **Batch slip scanning.** A warehouse or planning user photographs a stack of slips one after another (phone camera, or several images at once). Each slip is read (work order, material, quantity, confidence). The screen shows a running total per material, slips that couldn't be read go to a "needs a person" list, and nothing is issued until the totals are confirmed. Confirmed totals create or update requisitions. Each slip photo is kept as evidence.
- **Plan with a range, not one rate.** For each material, usage history gives a wastage distribution: typical (median) and bad batch (90th percentile), shown with the number of lots behind it. Requirements show the gross need at both levels. The planner chooses which level to plan to, and the supervisor approves it as part of the wastage-rate version. With fewer than 5 lots of history, the screen says "not enough history", and the approved manual rate is used. This covers the board example: "planned 6 legs, real range 3–6".
- **Suggested safety stock.** For each material: safety stock = z × standard deviation of daily usage × square root of the lead time in days, plus a share for wastage variation, with z set for a 95% service level (adjustable). Daily usage comes from issued requisitions and usage records. It's always labelled as a suggestion, shows the inputs and how much history it rests on, and is approved by the planning supervisor before it counts in shortages. It respects Koda's caution: specialised timber used for only one order never gets a suggestion.
- **Phone layout for warehouse staff**: stock counts, slip scanning and requisition issuing work well on a phone, with large tap areas.

### 14.3 Whole system

- **Monthly AI budget limit.** Admin sets a monthly budget in SGD. Alerts go to admin and department heads at 50%, 80% and 100%. At 100%, AI reading pauses and staff can still enter values by hand, unless admin raises the limit. The dashboard shows the current month's spend against the budget.
- **Weekly summary email.** Every Monday at 08:00 Singapore time, each department head gets their department's hours saved, AI cost, open issues or shortages, and items waiting for approval, in their chosen language. It's sent by a scheduled server function through a transactional email service (builder's choice, e.g. Resend), and users can unsubscribe in settings.
- **Design polish everywhere.** Keep the prototype's calm green look and both themes. Add proper loading skeletons, empty and error screens, live-update animations when someone else changes data (stock, approvals), focus states visible from the keyboard, and colour contrast meeting the WCAG AA accessibility standard.

## 15. Decided by the user

- Rebuild to a real-world standard: frontend, backend, interface and calculations.
- First customer: Koda (one company).
- Koda staff use it on real documents for a pilot (option b).
- Approach 1: React + Supabase + Claude.
- Koda agrees that documents are sent to Anthropic's Claude API for reading.
- Deadline about 8 weeks from now, and the user wants to finish earlier to leave time for improvements.
- The system will be sold to Koda, and Koda covers hosting and AI costs after the sale.

## 16. My calls (open to correction)

- Build in the order: foundation → 6B → 6C → pilot readiness.
- The advanced features in section 14, with the details as written there (the user chose the features and I filled in the details).
- Clarification emails open in the user's own email app and aren't sent by the server.
- Live and Demo workspaces are kept in one database.
- The stale stock limit defaults to 3 days.
- Extraction uses a cheap model by default and escalates to a stronger one when confidence is low.
- Documents have line items, and cross-check pairs them with shipment lines (builder check, Q1).
- Shipments carry their own lines, defaulting to the whole order (builder check, Q2).
- Koda runs the system day to day through simple admin screens: invite and disable staff, spreadsheet import with column mapping, baseline minutes, hourly cost and exchange rate. Model prices live in a config table the team updates (builder check, Q4).
- Prompts and import mappings are built against the prototype's sample templates first, then tuned when Koda's anonymised samples arrive. The importer lets you map columns, so an unknown NAV export format doesn't block it (builder check, Q5).
- Accounts: the team creates the Supabase and Anthropic accounts for development and the pilot. They move to Koda (Supabase project transfer, a new Anthropic key under Koda's account) once the sale is agreed. Development runs on the free tier, and the pilot uses Supabase Pro (about US$25 a month) so it doesn't pause and has backups.
- Stock carries a site (factory) from the start, because adding it later touches every 6C table (builder check, Q8).

## 17. Left to the builder

The exact component breakdown, the translation library, state management details, the hosting provider (Vercel or Cloudflare Pages), the database schema details beyond the entities above, and the visual polish, as long as it stays faithful to the prototype's look.

## 18. Open questions

- Monthly document volume and current manual hours (waiting on Caroline). This only affects the cost report, not the build.
- Whether 6C is confirmed. This decides what weeks 5–6 are spent on.
