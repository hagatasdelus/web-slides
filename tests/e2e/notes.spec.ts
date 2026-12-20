import { expect, test } from "./fixtures.ts";

const shown = (selector: string) => `.notes-group:not([hidden]) ${selector}`;

test("shows the notes of the current page with the next preview", async ({ page }) => {
  await page.goto("/demo/notes/6/");

  await expect(page.locator(shown("[data-notes]"))).toContainText("コピーボタン");
  await expect(page.locator(shown(".notes-preview"))).toHaveCount(2);
  await expect(page.locator("[data-counter]")).toHaveText("6 / 7");
});

test("hides the next preview on the last page", async ({ page }) => {
  await page.goto("/demo/notes/7/");

  await expect(page.locator(shown(".notes-preview"))).toHaveCount(1);
  await expect(page.locator(shown(".notes-preview-next"))).toHaveCount(0);
});

test("keeps the notes out of the audience page", async ({ page }) => {
  const response = await page.goto("/demo/7/");

  expect(await response?.text()).not.toContain("このページのノートはここに書く");
});

test("moves to the next page with the keyboard", async ({ page }) => {
  await page.goto("/demo/notes/6/");

  await page.keyboard.press("ArrowRight");

  await expect.poll(() => new URL(page.url()).pathname).toBe("/demo/notes/7/");
});
