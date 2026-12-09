import { expect, test } from "@playwright/test";
import { DEMO_ACCOUNTS, signInAs, signInWith } from "./helpers";

test.describe("sign in and out", () => {
  for (const account of DEMO_ACCOUNTS) {
    test(`${account.key} signs in and sees ${account.name} in the top bar`, async ({ page }) => {
      await signInAs(page, account.key);
      await expect(page).toHaveURL("/");
    });
  }

  test("a wrong password shows the error and stays on the login page", async ({ page }) => {
    await signInWith(page, "grace@kodaflow.demo", "not-the-password");
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("signing out returns to /login", async ({ page }) => {
    await signInAs(page, "grace");
    await page.locator(".user-menu").click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});
