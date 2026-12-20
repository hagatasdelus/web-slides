import { expect, test } from "./fixtures.ts";

test("keeps the page still while it is open", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();

  await page.keyboard.press("ArrowRight");

  await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
});

test("keeps the keyboard inside the grid", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("o");
  const cells = page.locator(".light-table-cell");
  await expect(cells.first()).toBeVisible();

  await cells.last().focus();
  await page.keyboard.press("Tab");

  await expect(cells.first()).toBeFocused();
});
