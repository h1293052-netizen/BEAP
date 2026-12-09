import { matchPath } from "react-router";
import type { Database } from "../lib/database.types";

export type AppRole = Database["public"]["Enums"]["app_role"];

/** The prototype's 25 views plus the admin data import. */
export type View =
  | "dashboard"
  | "documents"
  | "upload"
  | "extraction"
  | "crosscheck"
  | "crosscheck-detail"
  | "approvals"
  | "approval-detail"
  | "notifications"
  | "audit"
  | "settings"
  | "stock"
  | "requirements"
  | "requirement-detail"
  | "shortages"
  | "priorities"
  | "purchases"
  | "purchase-detail"
  | "usage"
  | "wastage"
  | "wastage-review"
  | "requisitions"
  | "requisition-detail"
  | "readiness"
  | "report"
  | "import";

export const viewPaths: Record<View, string> = {
  dashboard: "/",
  documents: "/shipments",
  upload: "/shipments/upload",
  extraction: "/shipments/extraction",
  crosscheck: "/crosscheck",
  "crosscheck-detail": "/crosscheck/:issueId",
  approvals: "/approvals",
  "approval-detail": "/approvals/:orderRef",
  notifications: "/notifications",
  audit: "/audit",
  settings: "/settings",
  stock: "/planning/stock",
  requirements: "/planning/requirements",
  "requirement-detail": "/planning/requirements/:orderRef",
  shortages: "/planning/shortages",
  priorities: "/planning/priorities",
  purchases: "/planning/purchases",
  "purchase-detail": "/planning/purchases/:materialId",
  usage: "/planning/usage",
  wastage: "/planning/wastage",
  "wastage-review": "/planning/wastage/review",
  requisitions: "/planning/requisitions",
  "requisition-detail": "/planning/requisitions/:requisitionId",
  readiness: "/planning/readiness",
  report: "/planning/report",
  import: "/admin/import",
};

export const allViews = Object.keys(viewPaths) as View[];

/**
 * Build the URL for a view. Extra params are ignored; a missing required
 * param throws (a programming error, not a user one).
 */
export function pathFor(view: View, params: Record<string, string> = {}): string {
  return viewPaths[view].replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined || value === "")
      throw new Error(`pathFor("${view}") needs the "${name}" param`);
    return encodeURIComponent(value);
  });
}

// Static paths first so "/planning/wastage/review" never reads as a param.
const pathOrder = [...allViews].sort(
  (a, b) => Number(viewPaths[a].includes(":")) - Number(viewPaths[b].includes(":")),
);

/** The view whose route matches `pathname`, or null. */
export function viewForPath(pathname: string): View | null {
  return pathOrder.find((v) => matchPath({ path: viewPaths[v], end: true }, pathname)) ?? null;
}

const alwaysAvailableViews: View[] = ["dashboard", "notifications", "settings"];

/** The prototype's `roleViews`, keyed by app role. */
export const viewsForRole: Record<AppRole, View[]> = {
  shipping_staff: [
    ...alwaysAvailableViews,
    "documents",
    "upload",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "audit",
  ],
  shipping_head: [
    ...alwaysAvailableViews,
    "documents",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "approvals",
    "approval-detail",
    "audit",
  ],
  planner: [
    ...alwaysAvailableViews,
    "stock",
    "requirements",
    "requirement-detail",
    "shortages",
    "priorities",
    "purchases",
    "purchase-detail",
    "usage",
    "requisitions",
    "requisition-detail",
    "readiness",
  ],
  planning_supervisor: [
    ...alwaysAvailableViews,
    "stock",
    "requirements",
    "requirement-detail",
    "shortages",
    "priorities",
    "purchases",
    "purchase-detail",
    "usage",
    "wastage",
    "wastage-review",
    "requisitions",
    "requisition-detail",
    "readiness",
    "report",
    "audit",
  ],
  warehouse: [...alwaysAvailableViews, "stock", "requisitions", "requisition-detail"],
  admin: [...alwaysAvailableViews, "audit", "import"],
};

export type Persona = "Grace" | "Mr Lim" | "Minh" | "Mai" | "Lan";

export const personaForRole: Record<Exclude<AppRole, "admin">, Persona> = {
  shipping_staff: "Grace",
  shipping_head: "Mr Lim",
  planner: "Minh",
  planning_supervisor: "Mai",
  warehouse: "Lan",
};

/** English display names; translate with t(). */
export const roleLabels: Record<AppRole, string> = {
  shipping_staff: "Shipping staff",
  shipping_head: "Shipping head",
  planner: "Production planner",
  planning_supervisor: "Planning supervisor",
  warehouse: "Warehouse staff",
  admin: "Administrator",
};

/** The prototype's `preferredRoleForView` plus import → admin. */
export const preferredRoleForView: Partial<Record<View, AppRole>> = {
  documents: "shipping_staff",
  upload: "shipping_staff",
  extraction: "shipping_staff",
  crosscheck: "shipping_staff",
  "crosscheck-detail": "shipping_staff",
  approvals: "shipping_head",
  "approval-detail": "shipping_head",
  audit: "planning_supervisor",
  stock: "warehouse",
  requirements: "planner",
  "requirement-detail": "planner",
  shortages: "planner",
  priorities: "planner",
  purchases: "planner",
  "purchase-detail": "planner",
  usage: "planner",
  wastage: "planning_supervisor",
  "wastage-review": "planning_supervisor",
  requisitions: "warehouse",
  "requisition-detail": "warehouse",
  readiness: "planner",
  report: "planning_supervisor",
  import: "admin",
};

/** The role to sign in as for `view` (the prototype falls back to Grace). */
export const requiredRoleFor = (view: View): AppRole =>
  preferredRoleForView[view] ?? "shipping_staff";

export function canAccess(role: AppRole, view: View): boolean {
  return viewsForRole[role]?.includes(view) ?? false;
}

/** i18n key of the prototype's `accessTooltip`; `{role}` is a translated role label. */
export const accessTooltipKey = "Sign in as {role} to open this.";
/** Lock-screen copy for live-workspace users: each person has one account, so "sign in as" would mislead. */
export const liveAccessKey = "This page is for {role}.";

/** The prototype's `titleMap` plus import. English; translate with t(). */
export const viewTitles: Record<View, string> = {
  dashboard: "Dashboard",
  documents: "Shipments & Documents",
  upload: "Add shipment documents",
  extraction: "Extraction review",
  crosscheck: "Cross-check",
  "crosscheck-detail": "Cross-check results",
  approvals: "Approvals",
  "approval-detail": "Approval detail",
  notifications: "Notifications",
  audit: "Audit Logs",
  settings: "Settings",
  stock: "Stock",
  requirements: "Material requirements",
  "requirement-detail": "Requirement detail",
  shortages: "Shortages",
  priorities: "Production priorities",
  purchases: "Purchase suggestions",
  "purchase-detail": "Purchase proposal",
  usage: "Production usage",
  wastage: "Wastage rates",
  "wastage-review": "Wastage review",
  requisitions: "Material requisitions",
  "requisition-detail": "Material requisition",
  readiness: "Production readiness",
  report: "Wastage report",
  import: "Data import",
};
