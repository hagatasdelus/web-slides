import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { audioLog, speechLog, stubAudio, stubSpeech } from "./tts-fakes.ts";

const twoWindows = async (context: BrowserContext, page: Page, number: number): Promise<Page> => {
  const audienceWindow = await context.newPage();
  await stubSpeech(audienceWindow);
  await stubAudio(audienceWindow);
  await openPresenter(audienceWindow, `/demo/${number}/`);
  await page.goto(`/demo/notes/${number}/`);
  await page.bringToFront();

  return audienceWindow;
};

test("starts and stops the reading from the notes window", async ({ page, context }) => {
  const audienceWindow = await twoWindows(context, page, 2);

  await page.keyboard.press("v");

  await expect(audienceWindow.locator(".deck")).toHaveAttribute("data-speaking", "true");
  await expect
    .poll(async () =>
      (await speechLog(audienceWindow)).spoken.some((line) =>
        line.includes("ブラウザでそのまま発表できます"),
      ),
    )
    .toBe(true);

  await page.keyboard.press("v");

  await expect(audienceWindow.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
});

test("toggles the telop from the notes window", async ({ page, context }) => {
  const audienceWindow = await twoWindows(context, page, 2);

  await expect(audienceWindow.locator(".telop")).toBeVisible();

  await page.keyboard.press("t");

  await expect(audienceWindow.locator(".telop")).toBeHidden();

  await page.keyboard.press("t");

  await expect(audienceWindow.locator(".telop")).toBeVisible();
});

test("says nothing from the notes window on a page without a telop", async ({ page, context }) => {
  const audienceWindow = await twoWindows(context, page, 4);

  await page.keyboard.press("v");
  await page.waitForTimeout(400);

  expect((await speechLog(audienceWindow)).spoken).toEqual([]);
  expect((await audioLog(audienceWindow)).played).toEqual([]);
});
