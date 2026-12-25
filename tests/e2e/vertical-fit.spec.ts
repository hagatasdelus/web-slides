import { expect, test } from "./fixtures.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("keeps every page readable on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/1/");

  const pages = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".slide")].map((slide) => {
      const box = slide.getBoundingClientRect();
      return {
        page: slide.dataset.page,
        width: Math.round(box.width),
        ratio: box.width / box.height,
        clipped: slide.scrollHeight - slide.clientHeight,
      };
    }),
  );

  expect(pages.length).toBeGreaterThan(1);
  for (const entry of pages) {
    expect(entry.width, `page ${entry.page}`).toBe(390);
    expect(entry.ratio, `page ${entry.page}`).toBeLessThanOrEqual(16 / 9 + 0.02);
    expect(entry.clipped, `page ${entry.page}`).toBe(0);
  }
});
