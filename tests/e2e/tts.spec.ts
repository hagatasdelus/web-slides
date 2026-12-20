import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { cutTheSync, speechLog, stubSpeech } from "./tts-fakes.ts";

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
});

test("reads the telop line aloud", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("ブラウザでそのまま発表できます"),
      ),
    )
    .toBe(true);
});

test("says nothing on a page without a telop line", async ({ page }) => {
  await openPresenter(page, "/demo/4/");
  await page.keyboard.press("v");
  await page.waitForTimeout(400);

  expect((await speechLog(page)).spoken).toEqual([]);
  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
});

test("stops when the page changes", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");
  await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");
  const before = (await speechLog(page)).calls.filter((call) => call === "cancel").length;

  await page.keyboard.press("ArrowRight");

  await expect
    .poll(async () => (await speechLog(page)).calls.filter((call) => call === "cancel").length)
    .toBeGreaterThan(before);
});

test("stops reading when fullscreen ends", async ({ page }) => {
  await cutTheSync(page);
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");
  await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");

  await page.evaluate(() => {
    document.dispatchEvent(new Event("fullscreenchange"));
  });

  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
});

test("stops reading when the light table opens", async ({ page }) => {
  await cutTheSync(page);
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");
  await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");

  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();

  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
});

test("keeps working without the speech API", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: undefined,
    });
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openPresenter(page, "/demo/2/");

  await page.keyboard.press("v");
  await page.keyboard.press("v");

  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
  expect(errors).toEqual([]);
});
