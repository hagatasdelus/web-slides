import { expect, test } from "./fixtures.ts";

const timer = (page: import("@playwright/test").Page) => page.locator("[data-timer]").first();

const seconds = (text: string | null): number =>
  (text ?? "")
    .split(":")
    .map(Number)
    .reduce((total, part) => total * 60 + part, 0);

test("keeps counting while the current slide endpoint fails", async ({ page, context }) => {
  await page.goto("/demo/3/");
  await expect(timer(page)).not.toHaveText("00:00", { timeout: 3000 });

  let currentSlideRequests = 0;
  await context.route("**/__current-slide**", (route) => {
    currentSlideRequests += 1;
    return route.abort();
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const before = seconds(await timer(page).textContent());
  await page.waitForTimeout(2500);

  expect(currentSlideRequests).toBeGreaterThan(0);
  expect(seconds(await timer(page).textContent())).toBeGreaterThanOrEqual(before + 2);
  expect(errors).toEqual([]);
});

test("keeps counting when the endpoint answers with an error", async ({ page, context }) => {
  await page.goto("/demo/3/");
  await expect(timer(page)).not.toHaveText("00:00", { timeout: 3000 });

  let currentSlideRequests = 0;
  await context.route("**/__current-slide**", (route) => {
    currentSlideRequests += 1;
    return route.fulfill({ status: 500, body: "boom" });
  });

  const before = seconds(await timer(page).textContent());
  await page.waitForTimeout(2500);

  expect(currentSlideRequests).toBeGreaterThan(0);
  expect(seconds(await timer(page).textContent())).toBeGreaterThanOrEqual(before + 2);
});
