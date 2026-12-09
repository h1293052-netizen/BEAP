# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: settings.spec.ts >> preferences >> at 390 px the menu drawer opens and closes
- Location: e2e/settings.spec.ts:24:3

# Error details

```
Error: locator.click: Target page, context or browser has been closed
Call log:
  - waiting for getByRole('button', { name: 'Open menu' })

```

```
Error: write EPIPE
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import { signInAs } from "./helpers";
  3  | 
  4  | test.describe("preferences", () => {
  5  |   test("Vietnamese and dark mode survive a reload", async ({ page }) => {
  6  |     await signInAs(page, "lan");
  7  |     await page.goto("/settings");
  8  |     await page.getByRole("button", { name: /Tiếng Việt/ }).click();
  9  |     await page.getByRole("button", { name: /Dark/ }).click();
  10 |     await expect(page.locator(".app")).toHaveClass(/dark/);
  11 |     await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();
  12 | 
  13 |     await page.reload();
  14 |     await expect(page.locator(".app")).toHaveClass(/dark/);
  15 |     await expect(page.getByRole("heading", { name: "Cài đặt" })).toBeVisible();
  16 | 
  17 |     // Put the shared demo account back the way it was.
  18 |     await page.getByRole("button", { name: /English/ }).click();
  19 |     await page.getByRole("button", { name: /Light|Sáng/ }).click();
  20 |     await expect(page.locator(".app")).not.toHaveClass(/dark/);
  21 |     await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  22 |   });
  23 | 
  24 |   test("at 390 px the menu drawer opens and closes", async ({ page }) => {
  25 |     await page.setViewportSize({ width: 390, height: 800 });
  26 |     await signInAs(page, "lan");
  27 |     const sidebar = page.locator("#app-sidebar");
  28 |     await expect(sidebar).not.toHaveClass(/open/);
> 29 |     await page.getByRole("button", { name: "Open menu" }).click();
     |     ^ Error: write EPIPE
  30 |     await expect(sidebar).toHaveClass(/open/);
  31 |     await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "Stock" }).click();
  32 |     await expect(page).toHaveURL(/\/planning\/stock$/);
  33 |     await expect(sidebar).not.toHaveClass(/open/);
  34 |     await page.getByRole("button", { name: "Open menu" }).click();
  35 |     await page.keyboard.press("Escape");
  36 |     await expect(sidebar).not.toHaveClass(/open/);
  37 |   });
  38 | });
  39 | 
```