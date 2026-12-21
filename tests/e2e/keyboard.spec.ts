import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/1/");
});

test("moves forward with the navigation keys", async ({ page }) => {
  for (const key of ["ArrowRight", "Space", "PageDown", "j", "l"]) {
    const before = await activePage(page);
    await page.keyboard.press(key);
    await expect.poll(() => activePage(page)).toBe(before + 1);
  }
});

test("moves backward with the navigation keys", async ({ page }) => {
  await page.goto("/demo/7/");

  for (const key of ["ArrowLeft", "PageUp", "h", "k"]) {
    const before = await activePage(page);
    await page.keyboard.press(key);
    await expect.poll(() => activePage(page)).toBe(before - 1);
  }
});

test("jumps to the first and the last page", async ({ page }) => {
  await page.goto("/demo/4/");

  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await expect.poll(() => activePage(page)).toBe(1);

  await page.keyboard.press("Shift+G");
  await expect.poll(() => activePage(page)).toBe(8);
});

test("ignores the second g when it comes too late", async ({ page }) => {
  await page.goto("/demo/4/");

  await page.keyboard.press("g");
  await page.waitForTimeout(700);
  await page.keyboard.press("g");

  await expect.poll(() => activePage(page)).toBe(4);
});

test("updates the url without reloading", async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { marker: string }).marker = "kept";
  });

  await page.keyboard.press("ArrowRight");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/demo/2/");
  expect(await page.evaluate(() => (window as unknown as { marker: string }).marker)).toBe("kept");
});

test("ignores keys pressed with a modifier", async ({ page }) => {
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("Meta+ArrowRight");

  await expect.poll(() => activePage(page)).toBe(1);
});

test("keeps the slide in place when the page is already the last one", async ({ page }) => {
  await page.goto("/demo/8/");
  await page.keyboard.press("ArrowRight");

  await expect.poll(() => activePage(page)).toBe(8);
});
