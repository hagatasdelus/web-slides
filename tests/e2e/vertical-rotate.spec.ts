import { expect, test } from "./fixtures.ts";

const landscape = { width: 844, height: 390 };
const portrait = { width: 390, height: 844 };

test.use({ viewport: portrait, hasTouch: true, isMobile: true });

const boxOf = (page: import("@playwright/test").Page, number: number) =>
  page.locator(`.slide[data-page="${number}"]`).boundingBox();

const inViewport = (box: { y: number; height: number } | null, height: number) =>
  box !== null && box.y >= 0 && box.y + box.height <= height;

test("brings the current page into view when the phone turns upright", async ({ page }) => {
  await page.setViewportSize(landscape);
  await page.goto("/demo/4/");
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "4");

  await page.setViewportSize(portrait);
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

  await expect.poll(async () => inViewport(await boxOf(page, 4), portrait.height)).toBe(true);
});

test("keeps the current page while turning sideways and upright again", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/3/");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "4");

  await page.setViewportSize(landscape);
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "5");

  await page.setViewportSize(portrait);
  await expect.poll(async () => inViewport(await boxOf(page, 5), portrait.height)).toBe(true);
});
