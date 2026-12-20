import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

const pressG = (page: import("@playwright/test").Page, repeat = false) =>
  page.evaluate((isRepeat) => {
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "g", repeat: isRepeat, bubbles: true }),
    );
  }, repeat);

test("jumps to the first page when g is pressed twice", async ({ page }) => {
  await page.goto("/demo/5/");

  await page.keyboard.press("g");
  await page.keyboard.press("g");

  await expect.poll(() => activePage(page)).toBe(1);
});

test("keeps the page when another key comes between the two g presses", async ({ page }) => {
  await page.goto("/demo/4/");

  await page.keyboard.press("g");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => activePage(page)).toBe(5);

  await pressG(page);
  await page.waitForTimeout(200);

  expect(await activePage(page)).toBe(5);
});

test("jumps to the first page for two g presses right after each other", async ({ page }) => {
  await page.goto("/demo/4/");

  await pressG(page);
  await pressG(page);

  await expect.poll(() => activePage(page)).toBe(1);
});

test("ignores key repeat for the first page shortcut", async ({ page }) => {
  await page.goto("/demo/4/");

  await pressG(page);
  await pressG(page, true);
  await pressG(page, true);
  await page.waitForTimeout(200);

  expect(await activePage(page)).toBe(4);
});

test("resets the first page shortcut when the focus moves", async ({ page }) => {
  await page.goto("/demo/6/");

  await pressG(page);
  await page.locator(".slide.active .code-copy").first().focus();
  await pressG(page);
  await page.waitForTimeout(200);

  expect(await activePage(page)).toBe(6);
});
