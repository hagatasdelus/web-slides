import { expect, test } from "./fixtures.ts";

test("keeps the previews readable on a landscape phone", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/demo/notes/2/");

  const metrics = await page.evaluate(() => {
    const box = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      const rect = element?.getBoundingClientRect();
      return rect === undefined
        ? null
        : {
            left: Math.round(rect.left),
            top: Math.round(rect.top),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
    };

    return {
      current: box(".notes-group:not([hidden]) .notes-preview:not(.notes-preview-next)"),
      next: box(".notes-group:not([hidden]) .notes-preview-next"),
      notes: box(".notes-group:not([hidden]) .notes-frame-notes"),
      footer: box(".notes-footer"),
      scroll: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    };
  });

  expect(metrics.current?.width).toBeGreaterThanOrEqual(160);
  expect(metrics.next?.width).toBeGreaterThanOrEqual(160);
  expect(metrics.current!.width / metrics.current!.height).toBeCloseTo(16 / 9, 1);
  expect(Math.abs(metrics.next!.top - metrics.current!.top)).toBeLessThanOrEqual(2);
  expect(metrics.notes!.top).toBeGreaterThanOrEqual(metrics.current!.top + metrics.current!.height);
  expect(metrics.notes!.top).toBeGreaterThanOrEqual(metrics.next!.top + metrics.next!.height);
  expect(metrics.footer!.top).toBeGreaterThan(metrics.notes!.top);
  expect(metrics.scroll).toBeLessThanOrEqual(1);
});
