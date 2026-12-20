import { expect, test } from "./fixtures.ts";

test.use({ hasTouch: true, viewport: { width: 844, height: 390 }, isMobile: true });

const touch = (
  page: import("@playwright/test").Page,
  type: "pointerdown" | "pointerup",
  id: number,
  x: number,
  y: number,
  primary: boolean,
) =>
  page.evaluate(
    ({ type, id, x, y, primary }) => {
      const deck = document.querySelector(".deck");
      deck?.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType: "touch",
          isPrimary: primary,
          clientX: x,
          clientY: y,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { type, id, x, y, primary },
  );

test("ignores a two finger tap", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await touch(page, "pointerdown", 1, 600, 300, true);
  await touch(page, "pointerdown", 2, 300, 300, false);
  await touch(page, "pointerup", 1, 600, 300, true);
  await touch(page, "pointerup", 2, 300, 300, false);

  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/demo\/2\/?$/);
});

test("still pages on a one finger tap", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await touch(page, "pointerdown", 1, 600, 300, true);
  await touch(page, "pointerup", 1, 600, 300, true);

  await expect(page).toHaveURL(/\/demo\/3\/?$/, { timeout: 5000 });
});
