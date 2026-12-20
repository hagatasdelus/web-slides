import { expect, test } from "./fixtures.ts";

test("toggles the presentation with f", async ({ page }) => {
  await page.goto("/demo/2/");

  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);

  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
});

test("does nothing when the browser has no fullscreen", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, "requestFullscreen", {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto("/demo/2/");
  await page.keyboard.press("f");

  await expect(page.locator(".slide.active")).toBeVisible();
  expect(errors).toEqual([]);
});
