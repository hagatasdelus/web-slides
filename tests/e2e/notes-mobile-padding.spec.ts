import { expect, test } from "./fixtures.ts";
import { measureNoteBody } from "./notes-metrics.ts";

for (const size of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`aligns note text vertical and horizontal gaps at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/6/");

    const metrics = await measureNoteBody(page);

    for (const edge of ["top", "right", "bottom", "left"] as const) {
      expect(Math.abs(metrics.padding[edge] - 16)).toBeLessThanOrEqual(1);
    }

    expect(metrics.firstTextAlign).toBe("start");
    expect(metrics.firstMarginTop).toBe(0);
    expect(metrics.lastMarginBottom).toBe(0);
    expect(Math.abs(metrics.topGap - metrics.leftGap)).toBeLessThanOrEqual(2);
    expect(metrics.topGap).toBeGreaterThanOrEqual(8);
    expect(metrics.topGap).toBeLessThanOrEqual(24);
    expect(metrics.leftGap).toBeGreaterThanOrEqual(8);
    expect(metrics.leftGap).toBeLessThanOrEqual(24);

    expect(metrics.previews.current.placeItems).toBe("center");
    expect(metrics.previews.current.ratio).toBeCloseTo(16 / 9, 1);
    expect(metrics.frameHorizontalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.pageVerticalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.pageHorizontalOverflow).toBeLessThanOrEqual(1);
  });
}

test("keeps spacing between note blocks while trimming the outer margins", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/long-demo/notes/16/");

  const metrics = await measureNoteBody(page);

  expect(metrics.count).toBeGreaterThanOrEqual(3);
  expect(metrics.firstMarginTop).toBe(0);
  expect(metrics.middleMarginTop).toBeGreaterThan(0);
  expect(metrics.middleMarginBottom).toBeGreaterThan(0);
  expect(metrics.lastMarginBottom).toBe(0);
});
