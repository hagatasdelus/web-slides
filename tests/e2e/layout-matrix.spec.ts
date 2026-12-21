import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

const decks = [{ slug: "demo", total: 8 }];

const measure = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const slides = [...document.querySelectorAll<HTMLElement>(".slide")].filter(
      (slide) => slide.getBoundingClientRect().height > 0,
    );
    const overflows = slides
      .map((slide) => ({
        page: slide.dataset.page,
        overX: slide.scrollWidth - slide.clientWidth,
        overY: slide.scrollHeight - slide.clientHeight,
      }))
      .filter((entry) => entry.overX > 1 || entry.overY > 1);

    const upright = document.documentElement.dataset.vertical === "true";

    const unreachable = slides.flatMap((slide) => {
      const body = slide.querySelector<HTMLElement>(".slide-body");
      if (upright || body === null || body.scrollHeight - body.clientHeight <= 1) {
        return [];
      }
      const overflowY = getComputedStyle(body).overflowY;
      return overflowY === "auto" ? [] : [{ page: slide.dataset.page, overflowY }];
    });

    const outside = slides.flatMap((slide) => {
      const body = slide.querySelector<HTMLElement>(".slide-body");
      if (body === null) {
        return [];
      }
      const style = getComputedStyle(body);
      const right = body.getBoundingClientRect().right - Number.parseFloat(style.paddingRight);
      return [...body.children]
        .map((child) => ({
          page: slide.dataset.page,
          tag: child.tagName.toLowerCase(),
          overRight: child.getBoundingClientRect().right - right,
        }))
        .filter((entry) => entry.overRight > 1);
    });

    return {
      visible: slides.length,
      overflows,
      unreachable,
      outside,
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

for (const viewport of viewports) {
  for (const deck of decks) {
    test(`keeps every page of ${deck.slug} inside ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);

      for (let number = 1; number <= deck.total; number += 1) {
        await openPresenter(page, `/${deck.slug}/${number}/`);

        const metrics = await measure(page);

        expect(metrics.visible, `page ${number}`).toBeGreaterThan(0);
        expect(metrics.overflows, `page ${number}`).toEqual([]);
        expect(metrics.outside, `page ${number}`).toEqual([]);
        expect(metrics.unreachable, `page ${number}`).toEqual([]);
        expect(metrics.documentOverflow, `page ${number}`).toBeLessThanOrEqual(1);
      }
    });
  }
}
