import { expect, test } from "./fixtures.ts";

const fire = (page: import("@playwright/test").Page, type: string, x: number, y: number) =>
  page.evaluate(
    ({ type, x, y }) => {
      const deck = document.querySelector('.deck[data-mode="audience"]');
      deck?.dispatchEvent(
        new PointerEvent(type, {
          pointerType: "pen",
          isPrimary: true,
          clientX: x,
          clientY: y,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { type, x, y },
  );

test("hides the dot and clears the shared pointer when the pointer is cancelled", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const dot = page.locator(".pointer-dot");
  await fire(page, "pointermove", 400, 300);
  await expect(dot).toBeVisible();

  await fire(page, "pointercancel", 400, 300);

  await expect(dot).toBeHidden();
  await expect
    .poll(
      async () => {
        const state = await (await request.get("/__current-slide?format=json")).json();
        return (state as { pointer: unknown }).pointer;
      },
      { timeout: 5000 },
    )
    .toBeNull();

  await fire(page, "pointermove", 500, 400);
  await expect(dot).toBeVisible();
});
