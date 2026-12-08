import { describe, expect, it } from "vitest";
import {
  accessTooltipKey,
  canAccess,
  pathFor,
  personaForRole,
  preferredRoleForView,
  requiredRoleFor,
  roleLabels,
  viewForPath,
  viewPaths,
  viewsForRole,
  type AppRole,
  type View,
} from "./access";

// Literal copy of the prototype's tables (src/App.tsx:3, :191-249).
const prototypeViews = [
  "dashboard",
  "documents",
  "upload",
  "extraction",
  "crosscheck",
  "crosscheck-detail",
  "approvals",
  "approval-detail",
  "notifications",
  "audit",
  "settings",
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
] as const;
const alwaysAvailableViews = ["dashboard", "notifications", "settings"];
const roleViews: Record<string, string[]> = {
  Grace: [
    ...alwaysAvailableViews,
    "documents",
    "upload",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "audit",
  ],
  "Mr Lim": [
    ...alwaysAvailableViews,
    "documents",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "approvals",
    "approval-detail",
    "audit",
  ],
  Minh: [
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
  Mai: [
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
  Lan: [...alwaysAvailableViews, "stock", "requisitions", "requisition-detail"],
};
const personas: Array<[Exclude<AppRole, "admin">, string]> = [
  ["shipping_staff", "Grace"],
  ["shipping_head", "Mr Lim"],
  ["planner", "Minh"],
  ["planning_supervisor", "Mai"],
  ["warehouse", "Lan"],
];
const allViews = [...prototypeViews, "import"] as const;

describe("access table", () => {
  it("has the prototype's 25 views plus import", () => {
    expect(Object.keys(viewPaths).sort()).toEqual([...allViews].sort());
  });

  for (const [role, persona] of personas) {
    it(`${role} (${persona}) matches the prototype for every view`, () => {
      expect(personaForRole[role]).toBe(persona);
      for (const view of allViews) {
        const expected = roleViews[persona].includes(view);
        expect([view, canAccess(role, view as View)]).toEqual([view, expected]);
      }
    });
  }

  it("admin gets dashboard, notifications, settings, audit and import only", () => {
    expect([...viewsForRole.admin].sort()).toEqual(
      ["audit", "dashboard", "import", "notifications", "settings"].sort(),
    );
    expect(canAccess("admin", "import")).toBe(true);
    expect(canAccess("admin", "stock")).toBe(false);
    expect(canAccess("shipping_head", "import")).toBe(false);
  });

  it("keeps the prototype's preferred roles", () => {
    expect(preferredRoleForView.approvals).toBe("shipping_head");
    expect(preferredRoleForView.stock).toBe("warehouse");
    expect(preferredRoleForView.audit).toBe("planning_supervisor");
    expect(preferredRoleForView.import).toBe("admin");
    expect(requiredRoleFor("dashboard")).toBe("shipping_staff");
    expect(roleLabels[requiredRoleFor("approvals")]).toBe("Shipping head");
    expect(accessTooltipKey).toBe("Sign in as {role} to open this.");
  });
});

describe("paths", () => {
  it("fills params", () => {
    expect(pathFor("crosscheck-detail", { issueId: "qty" })).toBe("/crosscheck/qty");
    expect(pathFor("approval-detail", { orderRef: "SO-1024", issueId: "x" })).toBe(
      "/approvals/SO-1024",
    );
    expect(pathFor("stock")).toBe("/planning/stock");
    expect(pathFor("import")).toBe("/admin/import");
  });

  it("throws when a required param is missing", () => {
    expect(() => pathFor("requirement-detail")).toThrow(/orderRef/);
  });

  it("maps a path back to its view", () => {
    expect(viewForPath("/")).toBe("dashboard");
    expect(viewForPath("/planning/wastage/review")).toBe("wastage-review");
    expect(viewForPath("/planning/wastage")).toBe("wastage");
    expect(viewForPath("/crosscheck/qty")).toBe("crosscheck-detail");
    expect(viewForPath("/nowhere")).toBeNull();
  });
});
