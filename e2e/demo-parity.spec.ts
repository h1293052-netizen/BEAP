import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers";

async function openDemoControls(page: Page) {
  await page.locator(".user-menu").click();
  await page.getByRole("menuitem", { name: "Demo controls" }).click();
  await expect(page.getByRole("heading", { name: "Demo controls" })).toBeVisible();
}

/** The gap figure on the SO-26041 requirement detail ("98 panels"). */
const gapFigure = (page: Page) => page.locator(".eyebrow", { hasText: "Current gap" }).locator("xpath=following-sibling::strong");

test.describe("prototype parity on the demo store", () => {
  test("Minh: gap 98, scenario load gives 120, reset restores 98", async ({ page }) => {
    await signInAs(page, "minh");
    await page.getByRole("link", { name: "Material requirements" }).click();
    await page.locator("tr.row-link", { hasText: "SO-26041" }).click();
    await expect(gapFigure(page)).toContainText("98");

    // Scenario loads are in-memory only (ruling R17), and the page stays put.
    await openDemoControls(page);
    await page.getByLabel("Scenario preset").selectOption("Baseline • 20% approved");
    await expect(gapFigure(page)).toContainText("120");

    // "Reset sample data" restores the selected preset, so pick Baseline first.
    await openDemoControls(page);
    await page.getByLabel("Scenario preset").selectOption("Baseline");
    await expect(gapFigure(page)).toContainText("98");
    await openDemoControls(page);
    await page.getByRole("button", { name: "Reset…" }).click();
    await page.getByRole("button", { name: "Reset sample data" }).click();
    await expect(gapFigure(page)).toContainText("98");
  });

  test("Grace: the cross-check list shows 3 open issues for SO-1024", async ({ page }) => {
    await signInAs(page, "grace");
    // The demo store lives in memory, so reach cross-check through the app, not a reload.
    await page.getByRole("link", { name: "Cross-check" }).click();
    await expect(page.getByText("No document sets sent to cross-check")).toBeVisible();

    await page.getByRole("link", { name: "Shipments & Documents" }).click();
    await page.locator("tr.row-link").first().click();
    await expect(page).toHaveURL(/\/shipments\/extraction$/);
    await page.getByRole("button", { name: "Confirm all high-confidence fields" }).click();

    // Verify each remaining field against the original until the handoff unblocks.
    const send = page.getByRole("button", { name: "Confirm and send to cross-check" });
    const confirmOriginal = page.getByRole("button", { name: "Confirm from original" });
    for (let step = 0; step < 10 && (await send.isDisabled()); step++) {
      if (await confirmOriginal.count()) await confirmOriginal.click();
      else await page.getByRole("button", { name: /^Review / }).click();
    }
    await expect(send).toBeEnabled();
    await send.click();

    await page.getByRole("link", { name: "Cross-check" }).click();
    const row = page.locator("tr.row-link", { hasText: "SO-1024" });
    await expect(row).toBeVisible();
    await expect(row.locator("td").nth(3)).toHaveText("3");
  });
});
