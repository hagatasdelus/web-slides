import { expect, test } from "./fixtures.ts";

import { activePage, openPresenter } from "./helpers.ts";

test("ignores a state reported for another deck", async ({ page }) => {
  await page.route("**/__current-slide?format=json", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ deck: "other", page: 5, updatedAt: new Date().toISOString() }),
    });
  });

  await page.goto("/demo/2/");
  await page.waitForTimeout(1200);

  expect(await activePage(page)).toBe(2);
  await expect(page).toHaveURL(/\/demo\/2\/?$/);
});

test("still follows the deck it is showing", async ({ page, request }) => {
  await openPresenter(page, "/demo/2/");
  await request.post("/__current-slide", { data: { deck: "other", page: 5 } });

  await request.post("/__current-slide", { data: { deck: "demo", page: 4 } });

  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(4);
});

test("ignores a channel message for another deck", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect.poll(() => activePage(page)).toBe(2);

  const send = (deck: string) =>
    page.evaluate((name) => {
      const channel = new BroadcastChannel("slides-state");
      channel.postMessage({
        deck: name,
        page: 6,
        selection: "",
        pointer: null,
        updatedAt: new Date().toISOString(),
      });
      channel.close();
    }, deck);

  await send("other");
  await page.waitForTimeout(500);
  expect(await activePage(page)).toBe(2);

  await send("demo");
  await expect.poll(() => activePage(page)).toBe(6);
});
