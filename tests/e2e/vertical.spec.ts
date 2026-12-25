import { expect, test } from "./fixtures.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

test.use({ viewport: portrait, hasTouch: true, isMobile: true });

test("stacks every slide while the device is upright", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/2/");

  await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
  await expect(page.locator(".hud")).toBeHidden();
  await expect(page.locator(".telop")).toBeHidden();
  await expect(page.locator(".slide:not(.active)").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("returns to the stage when the device turns sideways", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/2/");
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

  await page.setViewportSize(landscape);

  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
  await expect(page.locator(".hud")).toBeVisible();
  await expect(page.locator(".slide:not(.active)").first()).toBeHidden();

  const stage = await page.evaluate(() => {
    const box = document.querySelector(".stage")?.getBoundingClientRect();
    return { width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) };
  });
  expect(stage).toEqual(landscape);
});
