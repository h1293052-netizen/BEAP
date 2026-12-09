# KodaFlow

KodaFlow is the operations workspace for Koda Ltd, a Singapore furniture manufacturer. It has two parts:

- **6B AI Document Checking**: shipment documents, upload, extraction review, cross-check, approvals.
- **6C Production and Material Planning**: stock, requirements, shortages, priorities, purchase suggestions, usage, wastage, requisitions, readiness.

Stack: React 19, TypeScript (strict), Vite 7, Tailwind CSS 4, Supabase (Postgres, Auth, RLS).

Phase 1 is the foundation: domain modules, English and Vietnamese, the UI kit, the database schema with row-level security, sign-in and per-user preferences, role-based routes, audit log, notifications, settings and admin spreadsheet import. The planning and document screens still run on an in-memory demo store (demo workspace only; a page reload resets it).

## Local setup

You need Node 22 and Docker.

```bash
npm install
npm run db:start      # local Supabase (Postgres, Auth, REST) in Docker
npm run db:reset      # apply migrations to a clean database
```

Read the local connection details, then seed the five demo accounts and reset the demo workspace:

```bash
npx supabase status -o env      # API_URL, ANON_KEY, SERVICE_ROLE_KEY

SUPABASE_URL=<API_URL> \
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY> \
SUPABASE_ANON_KEY=<ANON_KEY> \
npm run seed:demo
```

Create `.env.local` (git-ignored) for the app:

```
VITE_SUPABASE_URL=<API_URL>
VITE_SUPABASE_ANON_KEY=<ANON_KEY>
VITE_SHOW_DEMO_ACCOUNTS=true
```

Then `npm run dev` and open http://localhost:5173.

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type-check and production build to `dist/` |
| `npm test` | Unit and component tests (Vitest) |
| `npm run db:test` | Database tests (pgTAP, includes RLS) |
| `npm run e2e` | End-to-end tests (Playwright, Chromium) |
| `npm run typecheck` | Type-check the app, scripts and e2e |
| `npm run db:types` | Regenerate `src/lib/database.types.ts` from the local database |

### End-to-end tests

`npm run e2e` starts the dev server itself and needs the local Supabase running and a `.env.local` as above. Its global setup re-runs the demo seed and reset and creates a test admin, so runs are repeatable. Because that uses the service-role key, it refuses to run unless the Supabase API is on `127.0.0.1` or `localhost`; set `E2E_ALLOW_REMOTE=1` only if you really mean to run it against a remote project. Tests run serially because the demo accounts share audit and notification rows. Install the browser once with `npx playwright install chromium`; to use a browser you already have, set `PW_CHROMIUM_PATH` to its executable.

## Demo accounts

Password for every account: `demo1234`. They only exist in the demo workspace and see sample data.

| Email | Role |
| --- | --- |
| grace@kodaflow.demo | Shipping staff |
| lim@kodaflow.demo | Shipping head |
| minh@kodaflow.demo | Production planner |
| mai@kodaflow.demo | Planning supervisor |
| lan@kodaflow.demo | Warehouse staff |

"Demo controls" (dashboard button and user menu, demo users only) loads a scenario into your session. "Reset sample data" restores the selected scenario and resets the shared demo audit log and notifications in the database.

## Roles and screens

Each role sees only the screens it can open in the sidebar. Opening another role's address directly shows a lock screen naming the role required. The source of truth is `src/app/access.ts`.

| Role | Screens |
| --- | --- |
| Shipping staff | Dashboard, Notifications, Settings, Shipments and documents, Upload, Extraction review, Cross-check, Audit logs |
| Shipping head | Dashboard, Notifications, Settings, Shipments and documents, Extraction review, Cross-check, Approvals, Audit logs |
| Production planner | Dashboard, Notifications, Settings, Stock, Material requirements, Shortages, Production priorities, Purchase suggestions, Production usage, Material requisitions, Production readiness |
| Planning supervisor | The planner screens, plus Wastage rates, Wastage review, Wastage report and Audit logs |
| Warehouse staff | Dashboard, Notifications, Settings, Stock, Material requisitions |
| Administrator | Dashboard, Notifications, Settings, Audit logs, Data import |

Administrators are not demo accounts; they work in the live workspace. The monthly AI budget (`app_settings.monthly_ai_budget_sgd`) is created by the core migration and is used from phase 2.

## Hosted setup (Supabase)

1. Create a Supabase project in the **Singapore** region (`ap-southeast-1`).
2. In the dashboard, **Authentication**:
   - **Sign In / Providers → Email**: turn off **Allow new users to sign up**. Accounts are created by an administrator (`create:admin`, and later the admin screens), never by self sign-up.
   - **URL Configuration**: set **Site URL** to the production address of the app (for example `https://kodaflow.yourcompany.com`) and add it, plus any preview or staging addresses, under **Redirect URLs**. Leave `http://localhost:5173` out of production unless you need it.
3. Link and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
4. Optionally seed the demo accounts against the hosted project (use the project URL, anon key and service-role key from the dashboard, Project Settings, API):
   ```bash
   SUPABASE_URL=https://<project-ref>.supabase.co \
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
   SUPABASE_ANON_KEY=<anon-key> \
   npm run seed:demo
   ```
5. Create the first administrator (prints a one-time password):
   ```bash
   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run create:admin -- admin@yourcompany.com "Full Name"
   ```
   Re-running it for an existing active admin is safe (the password is not changed). It refuses to turn an existing non-admin account into an admin, or to re-enable a disabled account, unless you add `--force` (for example `npm run create:admin -- someone@yourcompany.com "Full Name" --force`). It never touches demo-workspace accounts.
6. Deploy the static build (`npm run build`, output in `dist/`) to any static host, with browser-routing fallback to `index.html`. Set only these two build-time variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   Leave `VITE_SHOW_DEMO_ACCOUNTS` unset in production.

**Keys.** Never put the service-role key or any Anthropic API key in browser code or in a `VITE_` variable: everything with a `VITE_` prefix is bundled into the public site. Those keys are only for local scripts and, in later phases, server-side functions. Do not commit them or paste them into this file.

## CI

`.github/workflows/ci.yml` runs on every push and pull request: type-check (app, scripts and e2e), unit tests, build, local Supabase, a check that `src/lib/database.types.ts` matches the migrations, database tests, demo seed, then the Playwright suite. A newer run on the same branch cancels the one in progress. The Playwright report is uploaded as an artifact when a run fails.
