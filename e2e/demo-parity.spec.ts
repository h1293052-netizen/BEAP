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
  test("Minh: gap 98, scenario load gives 120, Baseline gives 98 again", async ({ page }) => {
    await signInAs(page, "minh");
    await page.getByRole("link", { name: "Material requirements" }).click();
    await page.locator("tr.row-link", { hasText: "SO-26041" }).click();
    await expect(gapFigure(page)).toContainText("98");

    // Scenario loads are in-memory only (ruling R17), and the page stays put.
    await openDemoControls(page);
    await page.getByLabel("Scenario preset").selectOption("Baseline • 20% approved");
    await expect(gapFigure(page)).toContainText("120");

    // Re-selecting the Baseline preset is another scenario load.
    await openDemoControls(page);
    await page.getByLabel("Scenario preset").selectOption("Baseline");
    await expect(gapFigure(page)).toContainText("98");
  });

  test("Reset sample data clears the shared demo history in the database", async ({ page, browser }) => {
    // Lan records a count: on-hand changes in memory, and an audit row is written to the database.
    await signInAs(page, "lan");
    await page.getByRole("link", { name: "Stock", exact: true }).click();
    const oakRow = page.locator("tr.row-link", { hasText: "MAT-OAK-PNL" });
    await expect(oakRow).toContainText("100 panels");
    await oakRow.click();
    await page.getByLabel("Counted on-hand quantity").fill("42");
    await page.getByLabel("Reason (required)").fill("e2e reset check");
    await page.getByRole("button", { name: "Save physical count" }).click();
    await expect(oakRow).toContainText("42 panels");

    // Mai reads the shared audit log from the database.
    const maiContext = await browser.newContext();
    const mai = await maiContext.newPage();
    try {
      await signInAs(mai, "mai");
      const countRow = () => mai.locator("tbody tr", { hasText: "Recorded verified physical count" });
      const openAudit = async () => {
        await mai.goto("/audit");
        await expect(mai.locator("main h1").first()).toBeVisible();
      };
      await openAudit();
      await expect(countRow()).toHaveCount(1);

      // A scenario load is in-memory only: the on-hand count resets, the database row stays.
      await openDemoControls(page);
      await page.getByLabel("Scenario preset").selectOption("Baseline");
      await expect(oakRow).toContainText("100 panels");
      await openAudit();
      await expect(countRow()).toHaveCount(1);

      // Only the explicit reset calls the RPC and clears the database history.
      await openDemoControls(page);
      await page.getByRole("button", { name: "Reset…" }).click();
      const resetResponse = page.waitForResponse((r) => r.url().includes("reset_demo_workspace"));
      await page.getByRole("button", { name: "Reset sample data" }).click();
      expect((await resetResponse).ok()).toBe(true);
      await expect(oakRow).toContainText("100 panels");
      await expect(async () => {
        await openAudit();
        await expect(countRow()).toHaveCount(0, { timeout: 1_000 });
      }).toPass({ timeout: 10_000 });
    } finally {
      await maiContext.close();
    }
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
    const confirmOriginal = page.getByRole("button", { name: "Confirm from original" }).first();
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
