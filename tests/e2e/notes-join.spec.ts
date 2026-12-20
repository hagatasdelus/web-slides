import { expect, test } from "./fixtures.ts";

test("a notes screen opened at the first page follows the running slide", async ({
  page,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/notes/1/");

  await expect(page).toHaveURL(/\/demo\/notes\/5\/?$/, { timeout: 5000 });
  await expect(page.locator('.notes[data-page="5"]')).toBeAttached();
  await expect(page.locator("[data-counter]").first()).toHaveText("5 / 7");
});

test("a notes screen opened on a later page moves the presentation there", async ({
  page,
  request,
}) => {
  await page.goto("/demo/notes/6/");

  await expect
    .poll(
      async () => {
        const state = await (await request.get("/__current-slide?format=json")).json();
        return state.page;
      },
      { timeout: 5000 },
    )
    .toBe(6);
  await expect(page).toHaveURL(/\/demo\/notes\/6\/?$/);
});
