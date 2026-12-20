import { expect, test } from "./fixtures.ts";

const CELL = ".light-table-cell";

test("jumps to the page of the focused cell with Space", async ({ page }) => {
  await page.goto("/demo/3/");

  await page.keyboard.press("o");
  await expect(page.locator(CELL)).toHaveCount(7);

  await page.locator(`${CELL}[data-page="5"]`).focus();
  await page.keyboard.press(" ");

  await expect.poll(() => new URL(page.url()).pathname).toBe("/demo/5/");
  await expect(page.locator(".light-table")).toHaveCount(0);
});

test("jumps to the page of the focused cell with Enter", async ({ page }) => {
  await page.goto("/demo/3/");

  await page.keyboard.press("o");
  await page.locator(`${CELL}[data-page="6"]`).focus();
  await page.keyboard.press("Enter");

  await expect.poll(() => new URL(page.url()).pathname).toBe("/demo/6/");
  await expect(page.locator(".light-table")).toHaveCount(0);
});

test("still pages with Space when the table is closed", async ({ page }) => {
  await page.goto("/demo/3/");

  await page.keyboard.press(" ");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/demo/4/");
});
