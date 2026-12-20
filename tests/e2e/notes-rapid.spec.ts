import { expect, test } from "./fixtures.ts";

test("a burst of key presses advances one page each", async ({ page, request }) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 2, selection: "", pointer: null },
  });

  await page.goto("/demo/notes/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  for (let press = 0; press < 4; press += 1) {
    await page.keyboard.press("ArrowRight");
  }

  await expect(page).toHaveURL(/\/demo\/notes\/6\/$/);

  await expect
    .poll(async () => {
      const state = await (await request.get("/__current-slide?format=json")).json();
      return (state as { page: number }).page;
    })
    .toBe(6);
});
