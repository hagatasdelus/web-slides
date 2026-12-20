import { expect, test } from "./fixtures.ts";

test("shows the script of the current page", async ({ page }) => {
  await page.goto("/demo/2/");

  await expect(page.locator(".telop")).toContainText("MDX で書いたスライド");
});

test("toggles the telop with t", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator(".telop")).toBeVisible();

  await page.keyboard.press("t");
  await expect(page.locator(".telop")).toBeHidden();

  await page.keyboard.press("t");
  await expect(page.locator(".telop")).toBeVisible();
});
