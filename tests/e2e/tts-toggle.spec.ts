import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { audioLog, cutTheSync, stubAudio } from "./tts-fakes.ts";

test.beforeEach(async ({ page }) => {
  await stubAudio(page);
  await cutTheSync(page);
  await page.route("**/audio/demo/2.mp3", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ status: 200, body: "" });
  });
});

test("a second press cancels a reading that is still loading", async ({ page }) => {
  await openPresenter(page, "/demo/2/");

  await page.keyboard.press("v");
  await page.keyboard.press("v");

  await page.waitForTimeout(800);

  const log = await audioLog(page);
  expect(log.played).toEqual([]);
});
