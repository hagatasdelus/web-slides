import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

const help = (page: import("@playwright/test").Page) => page.locator("dialog.help");

test("opens the key help with ?", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(help(page)).toBeHidden();

  await page.keyboard.press("?");

  await expect(help(page)).toBeVisible();
  await expect(help(page)).toContainText("次のページ");
  await expect(help(page)).toContainText("ライトテーブル");
  await expect(help(page)).toContainText("Esc");
  expect(await help(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true);
});

test("keeps the page while the help is open", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("?");

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");

  expect(await activePage(page)).toBe(2);
  await expect(help(page)).toBeVisible();
});

test("closes with ?", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  await page.keyboard.press("?");

  await expect(help(page)).toBeHidden();
});

test("closes with Esc and returns the focus", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  await page.keyboard.press("Escape");

  await expect(help(page)).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
});

test("closes with a click outside", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  await page.mouse.click(4, 4);

  await expect(help(page)).toBeHidden();
});

test("closes with the close button", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  await help(page).getByRole("button", { name: "閉じる" }).click();

  await expect(help(page)).toBeHidden();
});
