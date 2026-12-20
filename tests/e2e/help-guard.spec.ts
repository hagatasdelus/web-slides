import { expect, test } from "./fixtures.ts";

const help = (page: import("@playwright/test").Page) => page.locator("dialog[data-help]");

test("the notes screen ignores paging keys while the help is open", async ({ page }) => {
  await page.goto("/demo/notes/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "2");

  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  for (const key of ["ArrowRight", "Space", "ArrowLeft"]) {
    await page.keyboard.press(key);
  }

  await expect(page.locator(".notes")).toHaveAttribute("data-page", "2");
  await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);
  await expect(help(page)).toBeVisible();

  await page.keyboard.press("?");
  await expect(help(page)).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "3");
});

test("the audience screen ignores paging keys while the help is open", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("?");
  await expect(help(page)).toBeVisible();

  for (const key of ["ArrowRight", "Space", "ArrowLeft"]) {
    await page.keyboard.press(key);
  }

  await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  await expect(help(page)).toBeVisible();
});
