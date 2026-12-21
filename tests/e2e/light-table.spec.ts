import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/3/");
});

test("opens a grid of every page with o", async ({ page }) => {
  await page.keyboard.press("o");

  await expect(page.locator(".light-table")).toBeVisible();
  await expect(page.locator(".light-table-cell")).toHaveCount(8);
  await expect(page.locator('.light-table-cell[data-current="true"]')).toHaveAttribute(
    "data-page",
    "3",
  );
});

test("closes again with o and escape", async ({ page }) => {
  await page.keyboard.press("o");
  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toHaveCount(0);

  await page.keyboard.press("o");
  await page.keyboard.press("Escape");
  await expect(page.locator(".light-table")).toHaveCount(0);
});

test("jumps to the page that was clicked", async ({ page }) => {
  await page.keyboard.press("o");
  await page.locator('.light-table-cell[data-page="6"]').click();

  await expect.poll(() => activePage(page)).toBe(6);
  await expect(page.locator(".light-table")).toHaveCount(0);
});

test("focuses a cell so the grid can be driven by the keyboard", async ({ page }) => {
  await page.keyboard.press("o");

  await expect(page.locator('.light-table-cell[data-current="true"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");

  await expect.poll(() => activePage(page)).not.toBe(3);
});
