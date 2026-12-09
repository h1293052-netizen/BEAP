import { expect, test, type Page } from "@playwright/test";
import { allViews, requiredRoleFor, roleLabels } from "../src/app/access";
import { ADMIN, DEMO_ACCOUNTS, signInAs, signInWith, urlFor, viewsOf } from "./helpers";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

const LOCKED = "You don't have access to this page";

test.describe("role access", () => {
  for (const account of DEMO_ACCOUNTS) {
    test(`${account.key}: every allowed view loads without console errors`, async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await signInAs(page, account.key);
      for (const view of viewsOf(account.role)) {
        await page.goto(urlFor(view));
        await expect(page.locator("main h1").first()).toBeVisible();
        await expect(page.locator("main")).not.toContainText(LOCKED);
      }
      expect(errors).toEqual([]);
    });

    test(`${account.key}: views outside the role show the lock screen`, async ({ page }) => {
      await signInAs(page, account.key);
      const allowed = new Set(viewsOf(account.role));
      const denied = allViews.filter(
        (v) => !allowed.has(v) && v !== "approval-detail" && !urlFor(v).includes(":"),
      );
      for (const view of denied.slice(0, 2)) {
        await page.goto(urlFor(view));
        const required = roleLabels[requiredRoleFor(view)];
        await expect(page.locator("main")).toContainText(LOCKED);
        await expect(page.locator("main")).toContainText(required);
      }
    });
  }

  test("the Back button returns to the previous screen", async ({ page }) => {
    await signInAs(page, "minh");
    await page.getByRole("link", { name: "Stock", exact: true }).click();
    await expect(page).toHaveURL(/\/planning\/stock$/);
    await page.getByRole("link", { name: "Shortages", exact: true }).click();
    await expect(page).toHaveURL(/\/planning\/shortages$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/planning\/stock$/);
  });

  test("admin sees only the admin view set", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await signInWith(page, ADMIN.email, ADMIN.password);
    await expect(page.locator(".user-menu b")).toHaveText(ADMIN.name);
    for (const view of viewsOf("admin")) {
      await page.goto(urlFor(view));
      await expect(page.locator("main h1").first()).toBeVisible();
    }
    const nav = page.getByRole("navigation", { name: "Main menu" });
    await expect(nav.getByRole("link", { name: "Cross-check" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Data import" })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
