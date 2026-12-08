# BEAP

KodaFlow operations workspace (KODA) — built from the BEAP Figma prototype.
React 19 + TypeScript + Vite + Tailwind CSS 4. Runs fully client-side on sample data.

## Run

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check + production build to dist/
npm run preview  # serve the production build
```

## Demo sign-in

Password for every account: `demo1234`

| Email | Role |
| --- | --- |
| grace@kodaflow.demo | Shipping staff |
| lim@kodaflow.demo | Shipping head |
| minh@kodaflow.demo | Production planner |
| mai@kodaflow.demo | Planning supervisor |
| lan@kodaflow.demo | Warehouse staff |

## Features

- **AI Document Checking** — shipment documents, upload, extraction review, cross-check, approvals
- **Material Planning** — stock, requirements, shortages, priorities, purchase suggestions,
  production usage, wastage, requisitions, readiness and reports
- Notifications, audit log, settings (EN/VI language, text size, dark mode), demo scenarios
