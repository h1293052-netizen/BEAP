import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

test.describe("preferences", () => {
  test("Vietnamese and dark mode survive a reload", async ({ page }) => {
    await signInAs(page, "lan");
    await page.goto("/settings");
    try {
      // Both saves must be committed before reloading, or the reload races the network.
      // Each wait is tied to its own save by the request body.
      const saved = (field: "theme" | "lang") =>
        page.waitForResponse((r) => {
          if (!r.url().includes("/rest/v1/profiles") || r.request().method() !== "PATCH") return false;
          const body = r.request().postDataJSON() as Record<string, unknown> | null;
          return !!body && field in body;
        });
      const darkSaved = saved("theme");
      await page.getByRole("button", { name: /Dark/ }).click();
      const langSaved = saved("lang");
      await page.getByRole("button", { name: /Tiếng Việt/ }).click();
      const [darkResponse, langResponse] = await Promise.all([darkSaved, langSaved]);
      expect(darkResponse.ok()).toBe(true);
      expect(langResponse.ok()).toBe(true);
      await expect(page.locator(".app")).toHaveClass(/dark/);
      await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();

      await page.reload();
      await expect(page.locator(".app")).toHaveClass(/dark/);
      await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();
    } finally {
      // The demo accounts are shared: put the preferences back whatever happened.
      await page.getByRole("button", { name: /^English/ }).click();
      await page.getByRole("button", { name: /^Light|^Sáng/ }).click();
      await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
      await expect(page.locator(".app")).not.toHaveClass(/dark/);
    }
  });

  test("at 390 px the menu drawer opens and closes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await signInAs(page, "lan");
    const sidebar = page.locator("#app-sidebar");
    await expect(sidebar).not.toHaveClass(/open/);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(sidebar).toHaveClass(/open/);
    await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "Stock" }).click();
    await expect(page).toHaveURL(/\/planning\/stock$/);
    await expect(sidebar).not.toHaveClass(/open/);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.keyboard.press("Escape");
    await expect(sidebar).not.toHaveClass(/open/);
  });
});
