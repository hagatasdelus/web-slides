import { expect, test } from "./fixtures.ts";

test("never shows a clock before the client has read the start time", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  for (const path of ["/demo/3/", "/demo/notes/3/"]) {
    await page.goto(path);
    await expect(page.locator("[data-timer]"), path).toBeHidden();
  }

  await context.close();
});

test("shows the clock once the client is running", async ({ page }) => {
  await page.goto("/demo/3/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const timer = page.locator("[data-timer]");
  await expect(timer).toBeVisible();
  await expect(timer).toHaveText(/^\d{2}:\d{2}$/);
});
