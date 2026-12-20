import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import {
  audioLog,
  cutTheSync,
  serveRecording,
  speechLog,
  stubAudio,
  stubSpeech,
} from "./tts-fakes.ts";

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
});

test("plays the voice again after moving to a page with a line", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("ブラウザでそのまま発表できます"),
      ),
    )
    .toBe(true);

  await page.keyboard.press("ArrowRight");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("レイアウトはマーカーひとつで切り替わります"),
      ),
    )
    .toBe(true);
});

test("does not play again after v turns the voice off", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("ブラウザでそのまま発表できます"),
      ),
    )
    .toBe(true);

  await page.keyboard.press("ArrowRight");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("レイアウトはマーカーひとつで切り替わります"),
      ),
    )
    .toBe(true);

  await page.keyboard.press("v");
  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
  const before = (await speechLog(page)).spoken;

  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(500);

  expect((await speechLog(page)).spoken).toEqual(before);
  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
});

test("plays after moving from a page without a voice to a page with one", async ({ page }) => {
  await openPresenter(page, "/demo/4/");
  await page.keyboard.press("v");
  await page.waitForTimeout(400);

  expect((await speechLog(page)).spoken).toEqual([]);
  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");

  await page.keyboard.press("ArrowLeft");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("レイアウトはマーカーひとつで切り替わります"),
      ),
    )
    .toBe(true);
});

test("plays the recording automatically after moving to its page", async ({ page }) => {
  await cutTheSync(page);
  await stubAudio(page);
  await serveRecording(page, "demo", 3);

  await openPresenter(page, "/demo/2/");
  await page.keyboard.press("v");

  await expect
    .poll(async () =>
      (await speechLog(page)).spoken.some((line) =>
        line.includes("ブラウザでそのまま発表できます"),
      ),
    )
    .toBe(true);

  await page.keyboard.press("ArrowRight");

  await expect
    .poll(async () =>
      (await audioLog(page)).played.some((src) => src.includes("/audio/demo/3.mp3")),
    )
    .toBe(true);
});

test("keeps the telop on and off state after moving pages", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await expect(page.locator(".telop")).toBeVisible();

  await page.keyboard.press("t");
  await expect(page.locator(".telop")).toBeHidden();

  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "3");
  await expect(page.locator(".telop")).toBeHidden();

  await page.keyboard.press("t");
  await expect(page.locator(".telop")).toBeVisible();

  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  await expect(page.locator(".telop")).toBeVisible();
});
