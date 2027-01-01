import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";

const shown = (selector: string) => `.notes-group:not([hidden]) ${selector}`;

const sizes = [
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 900, height: 600 },
  { width: 800, height: 600 },
];

for (const size of sizes) {
  test(`frames the notes, Current and Next at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/6/");

    const panels = {
      notes: await page.locator(shown(".notes-notes")).boundingBox(),
      current: await page.locator(shown(".notes-current")).boundingBox(),
      next: await page.locator(shown(".notes-next")).boundingBox(),
    };
    const viewport = page.viewportSize()!;

    for (const box of Object.values(panels)) {
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
    }

    if (size.width >= 900) {
      expect(panels.notes!.x + panels.notes!.width).toBeLessThanOrEqual(panels.current!.x + 1);
      expect(panels.current!.y + panels.current!.height).toBeLessThanOrEqual(panels.next!.y + 1);
      expect(Math.abs(panels.current!.x - panels.next!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(panels.current!.y - panels.notes!.y)).toBeLessThanOrEqual(1);
    } else {
      expect(panels.current!.y + panels.current!.height).toBeLessThanOrEqual(panels.next!.y + 1);
      expect(panels.next!.y + panels.next!.height).toBeLessThanOrEqual(panels.notes!.y + 1);
      expect(Math.abs(panels.current!.x - panels.notes!.x)).toBeLessThanOrEqual(1);
    }

    const borders = await page.locator(shown(".notes-panel")).evaluateAll((elements) => {
      return elements.map((element) => getComputedStyle(element).borderTopWidth);
    });
    expect(borders).toHaveLength(3);
    expect(borders.every((width) => width === "1px")).toBe(true);

    const scroll = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      client: document.documentElement.clientHeight,
    }));
    expect(scroll.height).toBeLessThanOrEqual(scroll.client + 1);
  });
}

test("keeps the previews inside their panels and 16:9", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/6/");

  for (const selector of [".notes-current", ".notes-next"]) {
    const panel = (await page.locator(shown(selector)).boundingBox())!;
    const preview = (await page.locator(`${shown(selector)} .notes-preview`).boundingBox())!;

    expect(preview.width / preview.height).toBeCloseTo(16 / 9, 1);
    expect(preview.x).toBeGreaterThanOrEqual(panel.x);
    expect(preview.y).toBeGreaterThanOrEqual(panel.y);
    expect(preview.x + preview.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
    expect(preview.y + preview.height).toBeLessThanOrEqual(panel.y + panel.height + 1);
  }
});

test("drops the Next panel on the last page and the back link", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/8/");

  await expect(page.locator(shown(".notes-next"))).toHaveCount(0);
  await expect(page.locator(".notes-link")).toHaveCount(0);
  await expect(page.locator(shown(".notes-preview"))).toHaveCount(1);

  const current = (await page.locator(shown(".notes-current")).boundingBox())!;
  const notes = (await page.locator(shown(".notes-notes")).boundingBox())!;
  expect(notes.width).toBeGreaterThan(current.width);
});

test("keeps the page counter and the timer in the footer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/6/");

  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText("6");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");
  await expect(page.locator(".notes-footer [data-timer]")).toBeVisible();
});

test("keeps every demo preview's content inside its frame", async ({ page }) => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 900, height: 600 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/2/");

    const overflow = await page
      .locator(shown(".notes-preview .slide-body"))
      .evaluateAll((bodies) => bodies.map((body) => body.scrollHeight - body.clientHeight));
    expect(overflow).toHaveLength(2);
    for (const hidden of overflow) {
      expect(hidden).toBeLessThanOrEqual(1);
    }
  }
});

test("widens the notes panel into the previews' side space at 1280x720", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/6/");

  const notes = (await page.locator(shown(".notes-notes")).boundingBox())!;
  expect(notes.width).toBeGreaterThanOrEqual(page.viewportSize()!.width * 0.52);

  for (const selector of [".notes-current", ".notes-next"]) {
    const frame = (await page.locator(`${shown(selector)} .notes-frame`).boundingBox())!;
    const preview = (await page.locator(`${shown(selector)} .notes-preview`).boundingBox())!;

    expect(preview.x - frame.x).toBeLessThanOrEqual(56);
    expect(frame.x + frame.width - (preview.x + preview.width)).toBeLessThanOrEqual(56);
  }
});

const measureNoteBody = (page: Page) =>
  page.evaluate(() => {
    const px = (value: string) => parseFloat(value) || 0;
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
    const middle = children.length >= 3 ? children[1]! : null;
    const firstRect = first.getBoundingClientRect();
    const previews = [".notes-current", ".notes-next"].map((selector) => {
      const panel = document.querySelector<HTMLElement>(`.notes-group:not([hidden]) ${selector}`)!;
      const previewFrame = panel.querySelector<HTMLElement>(".notes-frame")!;
      const preview = panel.querySelector<HTMLElement>(".notes-preview")!;
      const previewRect = preview.getBoundingClientRect();
      return {
        placeItems: getComputedStyle(previewFrame).placeItems,
        ratio: previewRect.width / previewRect.height,
      };
    });

    return {
      paddingTop: px(style.paddingTop),
      paddingLeft: px(style.paddingLeft),
      leftGap: firstRect.left - frameRect.left,
      topGap: firstRect.top - frameRect.top,
      firstMarginTop: px(getComputedStyle(first).marginTop),
      lastMarginBottom: px(getComputedStyle(last).marginBottom),
      middleMarginTop: middle ? px(getComputedStyle(middle).marginTop) : null,
      middleMarginBottom: middle ? px(getComputedStyle(middle).marginBottom) : null,
      textAlign: getComputedStyle(first).textAlign,
      firstTag: first.tagName,
      previews,
      pageVerticalOverflow:
        document.documentElement.scrollHeight - document.documentElement.clientHeight,
      pageHorizontalOverflow:
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

test("left-aligns desktop note blocks without moving the previews", async ({ page }) => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 900, height: 600 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/6/");
    await page.evaluate(() => document.fonts.ready);

    const metrics = await measureNoteBody(page);

    expect(metrics.paddingLeft).toBe(16);
    expect(Math.abs(metrics.leftGap - metrics.paddingLeft)).toBeLessThanOrEqual(2);
    expect(metrics.textAlign).toBe("start");
    for (const preview of metrics.previews) {
      expect(preview.placeItems).toBe("center");
      expect(Math.abs(preview.ratio - 16 / 9)).toBeLessThanOrEqual(0.05);
    }
    expect(metrics.pageVerticalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.pageHorizontalOverflow).toBeLessThanOrEqual(1);
  }
});

test("trims desktop note outer margins without changing vertical padding", async ({ page }) => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 900, height: 600 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/demo/notes/6/");
    await page.evaluate(() => document.fonts.ready);

    const metrics = await measureNoteBody(page);

    expect(metrics.paddingTop).toBe(12);
    expect(metrics.firstMarginTop).toBe(0);
    expect(Math.abs(metrics.topGap - metrics.paddingTop)).toBeLessThanOrEqual(2);
    expect(metrics.lastMarginBottom).toBe(0);
  }
});

test("trims outer margins of mixed desktop note blocks and keeps spacing between them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/long-demo/notes/16/");
  await page.evaluate(() => document.fonts.ready);

  const metrics = await measureNoteBody(page);

  expect(metrics.firstTag).toBe("UL");
  expect(metrics.paddingTop).toBe(12);
  expect(metrics.firstMarginTop).toBe(0);
  expect(Math.abs(metrics.topGap - metrics.paddingTop)).toBeLessThanOrEqual(2);
  expect(metrics.lastMarginBottom).toBe(0);
  expect(metrics.middleMarginTop).toBeGreaterThan(0);
  expect(metrics.middleMarginBottom).toBeGreaterThan(0);
});
