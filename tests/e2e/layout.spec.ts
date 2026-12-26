import { expect, test } from "./fixtures.ts";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
];

for (const viewport of viewports) {
  test(`keeps the slide content inside ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/demo/2/");

    const metrics = await page.evaluate(() => {
      const slide = document.querySelector<HTMLElement>(".slide.active");
      if (slide === null) {
        throw new Error("the slide is missing");
      }

      const rect = slide.getBoundingClientRect();
      return {
        withinWidth: slide.scrollWidth <= slide.clientWidth + 1,
        withinHeight: slide.scrollHeight <= slide.clientHeight + 1,
        coversViewport: rect.width >= window.innerWidth - 1,
        noScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      };
    });

    expect(metrics.withinWidth).toBe(true);
    expect(metrics.withinHeight).toBe(true);
    expect(metrics.coversViewport).toBe(true);
    expect(metrics.noScroll).toBe(true);
  });
}

test.describe("on a phone held upright", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("stacks the slides when the device is held upright", async ({ page }) => {
    await page.goto("/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

    const first = await page.locator(".slide").first().boundingBox();
    const second = await page.locator(".slide").nth(1).boundingBox();
    if (first === null || second === null) {
      throw new Error("the slides were not laid out");
    }

    expect(second.y, "the second slide starts below the first").toBeGreaterThanOrEqual(
      first.y + first.height - 1,
    );
  });
});
