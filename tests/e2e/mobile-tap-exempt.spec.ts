import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

test("does not page when the tap lands on a code block", async ({ page }) => {
  await page.goto("/demo/6/");

  const block = page.locator(".slide.active .code-block").first();
  await expect(block).toBeVisible();
  await block.tap({ position: { x: 260, y: 30 } });

  await expect.poll(() => activePage(page)).toBe(6);
});

test("does not page when the tap lands on the copy button", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/demo/6/");

  const copy = page.locator(".slide.active .code-copy").first();
  await expect(copy).toBeVisible();
  await copy.tap();

  await expect.poll(() => activePage(page)).toBe(6);
});

test("still pages when the tap lands beside the code", async ({ page }) => {
  await page.goto("/demo/6/");

  await page.touchscreen.tap(800, 120);

  await expect.poll(() => activePage(page)).toBe(7);
});
