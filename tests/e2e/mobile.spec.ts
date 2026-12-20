import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

test("moves forward by tapping the right half", async ({ page }) => {
  await page.goto("/demo/1/");

  await page.touchscreen.tap(700, 200);

  await expect.poll(() => activePage(page)).toBe(2);
});

test("moves backward by tapping the left half", async ({ page }) => {
  await page.goto("/demo/3/");

  await page.touchscreen.tap(140, 200);

  await expect.poll(() => activePage(page)).toBe(2);
});

test("moves forward by swiping left", async ({ page }) => {
  await page.goto("/demo/2/");

  await swipe(page, 700, 300);

  await expect.poll(() => activePage(page)).toBe(3);
});

test("moves backward by swiping right", async ({ page }) => {
  await page.goto("/demo/4/");

  await swipe(page, 200, 700);

  await expect.poll(() => activePage(page)).toBe(3);
});

test("ignores a short swipe", async ({ page }) => {
  await page.goto("/demo/4/");

  await swipe(page, 400, 430);

  await expect.poll(() => activePage(page)).toBe(4);
});

async function swipe(
  page: import("@playwright/test").Page,
  fromX: number,
  toX: number,
): Promise<void> {
  await page.evaluate(
    ({ start, end }) => {
      const target = document.querySelector<HTMLElement>('.deck[data-mode="audience"]');
      if (target === null) {
        throw new Error("the deck is missing");
      }

      const event = (type: string, x: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 1,
            pointerType: "touch",
            clientX: x,
            clientY: 200,
          }),
        );

      event("pointerdown", start);
      event("pointerup", end);
    },
    { start: fromX, end: toX },
  );
}
