import { expect, type Page } from "@playwright/test";
import { viewPaths, viewsForRole, type AppRole, type View } from "../src/app/access";

export const PASSWORD = "demo1234";

export const DEMO_ACCOUNTS = [
  { key: "grace", name: "Grace", role: "shipping_staff" },
  { key: "lim", name: "Mr Lim", role: "shipping_head" },
  { key: "minh", name: "Minh", role: "planner" },
  { key: "mai", name: "Mai", role: "planning_supervisor" },
  { key: "lan", name: "Lan", role: "warehouse" },
] as const satisfies ReadonlyArray<{ key: string; name: string; role: AppRole }>;

export type DemoKey = (typeof DEMO_ACCOUNTS)[number]["key"];

/** A non-demo (live workspace) admin that global setup creates for this suite. */
export const ADMIN = {
  email: "e2e-admin@kodaflow.example",
  name: "E2E Admin",
  password: "e2e-admin-1234",
} as const;

export async function signInWith(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(email);
  await page.locator(".password-input input").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signInAs(page: Page, key: DemoKey) {
  const account = DEMO_ACCOUNTS.find((a) => a.key === key)!;
  await signInWith(page, `${key}@kodaflow.demo`, PASSWORD);
  await expect(page.locator(".user-menu b")).toHaveText(account.name);
}

/** Concrete URL for a view; detail views get a known-good id. */
const sampleParams: Partial<Record<View, string>> = {
  "crosscheck-detail": "/crosscheck/destination",
  "approval-detail": "/approvals/SO-1024",
  "requirement-detail": "/planning/requirements/SO-26041",
  "purchase-detail": "/planning/purchases/MAT-OAK-PNL",
  "requisition-detail": "/planning/requisitions/MR-26010",
};
export const urlFor = (view: View) => sampleParams[view] ?? viewPaths[view];

export const viewsOf = (role: AppRole) => viewsForRole[role];
