import { expect, test } from "./fixtures.ts";

import {
  audioLog,
  cutTheSync,
  serveRecording,
  speechLog,
  stubAudio,
  stubSpeech,
} from "./tts-fakes.ts";

test("plays the recording when the deck has one", async ({ page }) => {
  await cutTheSync(page);
  await stubSpeech(page);
  await stubAudio(page);
  await serveRecording(page, "demo", 2);

  await page.goto("/demo/2/");
  await page.keyboard.press("v");

  await expect.poll(async () => (await audioLog(page)).played).toEqual(["/audio/demo/2.mp3"]);
  expect((await speechLog(page)).spoken).toEqual([]);
});

test("reads the page when the recording is missing", async ({ page }) => {
  await cutTheSync(page);
  await stubSpeech(page);
  await stubAudio(page);

  await page.goto("/demo/2/");
  await page.keyboard.press("v");

  await expect.poll(async () => (await speechLog(page)).spoken.length).toBe(1);
  expect((await audioLog(page)).played).toEqual([]);
});

test("stops the recording on the next page", async ({ page }) => {
  await cutTheSync(page);
  await stubAudio(page);
  await serveRecording(page, "demo", 2);

  await page.goto("/demo/2/");
  await page.keyboard.press("v");
  await expect.poll(async () => (await audioLog(page)).played.length).toBe(1);

  await page.keyboard.press("ArrowRight");

  await expect.poll(async () => (await audioLog(page)).paused).toEqual(["/audio/demo/2.mp3"]);
});
