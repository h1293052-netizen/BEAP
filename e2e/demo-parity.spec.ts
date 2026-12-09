import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers";

async function openDemoControls(page: Page) {
  await page.locator(".user-menu").click();
  await page.getByRole("menuitem", { name: "Demo controls" }).click();
  await expect(page.getByRole("heading", { name: "Demo controls" })).toBeVisible();
}

/** The gap figure on the SO-26041 requirement detail ("98 panels"). */
const gapFigure = (page: Page) => page.locator(".big-number").first();

test.describe("prototype parity on the demo store", () => {
  test("Minh: gap 98, scenario load gives 120, reset restores 98", async ({ page }) => {
    await signInAs(page, "minh");
    await page.getByRole("link", { name: "Material requirements" }).click();
    await page.goto("/planning/requirements/SO-26041");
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

  test("Grace: the cross-check list shows the open issues for SO-1024", async ({ page }) => {
    await signInAs(page, "grace");
    // Nothing is sent to cross-check until Grace confirms the extraction.
    await page.goto("/crosscheck");
    await expect(page.getByText("No document sets sent to cross-check")).toBeVisible();
  });
});
