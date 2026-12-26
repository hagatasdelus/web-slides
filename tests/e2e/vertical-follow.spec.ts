import { expect, test } from "./fixtures.ts";

const portrait = { width: 390, height: 844 };

test.use({ viewport: portrait, hasTouch: true, isMobile: true });

test("scrolls to the page the keys pick", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/2/");

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  await expect(page.locator(".deck")).toHaveAttribute("data-page", "4");
  const box = await page.locator('.slide[data-page="4"]').boundingBox();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(portrait.height);
});

test("opens on the page in the link", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/5/");

  const box = await page.locator('.slide[data-page="5"]').boundingBox();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(portrait.height);
});
