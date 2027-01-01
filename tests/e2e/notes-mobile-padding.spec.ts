import { expect, test } from "./fixtures.ts";

for (const size of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`aligns note text vertical and horizontal gaps at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/6/");

    const metrics = await page.evaluate(() => {
      const frame = document.querySelector<HTMLElement>(
        ".notes-group:not([hidden]) .notes-frame-notes",
      )!;
      const style = getComputedStyle(frame);
      const frameRect = frame.getBoundingClientRect();
      const children = [...frame.children].filter((child) => {
        const rect = child.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      const first = children[0]!;
      const last = children[children.length - 1]!;
      const firstRect = first.getBoundingClientRect();
      const px = (value: string) => parseFloat(value) || 0;
      const preview = document.querySelector<HTMLElement>(
        ".notes-group:not([hidden]) .notes-current .notes-preview",
      )!;
      const previewStyle = getComputedStyle(preview.parentElement!);

      return {
        padding: {
          top: px(style.paddingTop),
          right: px(style.paddingRight),
          bottom: px(style.paddingBottom),
          left: px(style.paddingLeft),
        },
        firstTextAlign: getComputedStyle(first).textAlign,
        firstMarginTop: px(getComputedStyle(first).marginTop),
        lastMarginBottom: px(getComputedStyle(last).marginBottom),
        topGap: firstRect.top - frameRect.top,
        leftGap: firstRect.left - frameRect.left,
        previewPlaceItems: previewStyle.placeItems,
        previewRatio:
          preview.getBoundingClientRect().width / preview.getBoundingClientRect().height,
        frameHorizontalOverflow: frame.scrollWidth - frame.clientWidth,
        pageVerticalOverflow:
          document.documentElement.scrollHeight - document.documentElement.clientHeight,
        pageHorizontalOverflow:
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });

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

    expect(metrics.previewPlaceItems).toBe("center");
    expect(metrics.previewRatio).toBeCloseTo(16 / 9, 1);
    expect(metrics.frameHorizontalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.pageVerticalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.pageHorizontalOverflow).toBeLessThanOrEqual(1);
  });
}

test("keeps spacing between note blocks while trimming the outer margins", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/long-demo/notes/16/");

  const metrics = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>(
      ".notes-group:not([hidden]) .notes-frame-notes",
    )!;
    const children = [...frame.children];
    const px = (value: string) => parseFloat(value) || 0;
    const first = children[0]!;
    const middle = children[1]!;
    const last = children[children.length - 1]!;

    return {
      count: children.length,
      firstMarginTop: px(getComputedStyle(first).marginTop),
      middleMarginTop: px(getComputedStyle(middle).marginTop),
      middleMarginBottom: px(getComputedStyle(middle).marginBottom),
      lastMarginBottom: px(getComputedStyle(last).marginBottom),
    };
  });

  expect(metrics.count).toBeGreaterThanOrEqual(3);
  expect(metrics.firstMarginTop).toBe(0);
  expect(metrics.middleMarginTop).toBeGreaterThan(0);
  expect(metrics.middleMarginBottom).toBeGreaterThan(0);
  expect(metrics.lastMarginBottom).toBe(0);
});
