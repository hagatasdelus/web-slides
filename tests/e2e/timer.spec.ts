import { expect, test } from "./fixtures.ts";

const timer = (page: import("@playwright/test").Page) => page.locator("[data-timer]").first();

test("starts counting on the second page", async ({ page }) => {
  await page.goto("/demo/2/");

  await expect(timer(page)).not.toHaveText("00:00", { timeout: 3000 });
});

test("keeps counting after a reload", async ({ page }) => {
  await page.goto("/demo/3/");
  await page.waitForTimeout(1500);
  const before = await timer(page).textContent();

  await page.reload();
  await expect(timer(page)).not.toHaveText("00:00");
  expect(await timer(page).textContent()).not.toBeNull();
  expect(before).not.toBeNull();
});

test("resets on the first page and forgets the start time", async ({ page }) => {
  await page.goto("/demo/3/");
  await page.waitForTimeout(1200);

  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "1");
  await expect(timer(page)).toHaveText("00:00");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith("slides:timer:")),
    ),
  ).toEqual([]);
});

test("shows the same timer on the notes screen", async ({ page }) => {
  await page.goto("/demo/notes/3/");

  await expect(timer(page)).not.toHaveText("00:00", { timeout: 3000 });
});

test("resets the elapsed time when entered from the deck top without a page number", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "slides:timer:demo",
      JSON.stringify({ startedAt: Date.now() - 60 * 60 * 1000 }),
    );
  });

  await page.goto("/");
  await page.locator(".deck-list-link").first().click();

  await expect(page).toHaveURL(/\/demo\/$/);
  await expect(timer(page)).toHaveText("00:00");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("slides:timer:demo")))
    .toBeNull();

  await page.keyboard.press("ArrowRight");
  await expect(timer(page)).not.toHaveText("1:00:00", { timeout: 3000 });
});

test("keeps the elapsed time when opened directly at a numbered page", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "slides:timer:demo",
      JSON.stringify({ startedAt: Date.now() - 60 * 60 * 1000 }),
    );
  });

  await page.goto("/demo/3/");

  await expect(timer(page)).toHaveText(/^1:0[01]:\d\d$/, { timeout: 3000 });
  expect(await page.evaluate(() => localStorage.getItem("slides:timer:demo"))).not.toBeNull();
});

test("does not reset the elapsed time when opened explicitly at the first page", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "slides:timer:demo",
      JSON.stringify({ startedAt: Date.now() - 60 * 60 * 1000 }),
    );
  });

  await page.goto("/demo/1/");

  await expect(timer(page)).toHaveText(/^1:0[01]:\d\d$/, { timeout: 3000 });
  expect(await page.evaluate(() => localStorage.getItem("slides:timer:demo"))).not.toBeNull();
});
