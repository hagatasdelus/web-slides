import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("leaves the reading area alone while upright", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

  await page.touchscreen.tap(320, 500);
  await page.waitForTimeout(400);

  expect(await activePage(page)).toBe(2);
  await expect(page).toHaveURL(/\/demo\/2\/?$/);
});

test("pages again once the device is turned sideways", async ({ page }) => {
  await page.goto("/demo/2/");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");

  await page.touchscreen.tap(700, 200);

  await expect.poll(() => activePage(page)).toBe(3);
});
