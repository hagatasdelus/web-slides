import { expect, test } from "./fixtures.ts";

const cursorOf = (page: import("@playwright/test").Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).cursor);

test("shows a pointer over the stage", async ({ page }) => {
  await page.goto("/demo/2/");

  expect(await cursorOf(page, ".stage")).toBe("pointer");
  expect(await cursorOf(page, ".deck")).toBe("pointer");
  expect(await cursorOf(page, ".slide.active")).toBe("pointer");
});

test("shows a pointer over the notes operation area", async ({ page }) => {
  await page.goto("/demo/notes/2/");

  expect(
    await cursorOf(page, ".notes-group:not([hidden]) .notes-preview:not(.notes-preview-next)"),
  ).toBe("pointer");
});
