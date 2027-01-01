import { expect, test } from "./fixtures.ts";

test("follows a page change made in another window", async ({ page, context }) => {
  const audienceWindow = await context.newPage();
  await audienceWindow.goto("/demo/2/");
  await page.goto("/demo/notes/2/");

  await audienceWindow.bringToFront();
  await audienceWindow.keyboard.press("ArrowRight");

  await expect(page).toHaveURL(/\/demo\/notes\/3\/?$/, { timeout: 5000 });
  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText("3");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");
});
