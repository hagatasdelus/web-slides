import { expect, test } from "./fixtures.ts";

const timer = (page: import("@playwright/test").Page) => page.locator("[data-timer]").first();

test("shows hours once the talk passes one hour", async ({ page }) => {
  await page.goto("/demo/3/");
  await page.evaluate(() => {
    localStorage.setItem(
      "slides:timer:demo",
      JSON.stringify({ startedAt: Date.now() - 3_725_000 }),
    );
  });
  await page.reload();

  await expect(timer(page)).toHaveText(/^1:02:\d\d$/);
});

test("keeps the elapsed time across a reload", async ({ page }) => {
  await page.goto("/demo/3/");
  await expect(timer(page)).not.toHaveText("00:00", { timeout: 3000 });
  const before = seconds(await timer(page).textContent());

  await page.waitForTimeout(1500);
  await page.reload();
  await expect(timer(page)).not.toHaveText("00:00");

  const after = seconds(await timer(page).textContent());
  expect(after).toBeGreaterThanOrEqual(before + 1);
});

function seconds(text: string | null): number {
  const parts = (text ?? "").split(":").map(Number);
  return parts.reduce((total, part) => total * 60 + part, 0);
}
