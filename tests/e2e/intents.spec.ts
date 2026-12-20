import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { speechLog, stubSpeech } from "./tts-fakes.ts";

const send = (page: Page, data: unknown) =>
  page.evaluate((value) => {
    const channel = new BroadcastChannel("slides-intent");
    channel.postMessage(value);
    channel.close();
  }, data);

test("ignores an intent that is not for its deck or not a known key", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openPresenter(page, "/demo/2/");
  await expect(page.locator(".telop")).toBeVisible();

  await send(page, { deck: "other", intent: "telop" });
  await send(page, { deck: "demo", intent: "light-table" });
  await send(page, { deck: "demo" });
  await send(page, "telop");
  await send(page, null);
  await page.waitForTimeout(300);

  await expect(page.locator(".telop")).toBeVisible();
  await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  await expect(page.locator(".light-table")).toBeHidden();
  expect(errors).toEqual([]);

  await send(page, { deck: "demo", intent: "telop" });
  await expect(page.locator(".telop")).toBeHidden();
});

test("does not start a reading for another deck", async ({ page }) => {
  await stubSpeech(page);
  await openPresenter(page, "/demo/2/");

  await send(page, { deck: "other", intent: "speech" });
  await page.waitForTimeout(400);

  expect((await speechLog(page)).spoken).toEqual([]);
  await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");

  await send(page, { deck: "demo", intent: "speech" });
  await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");
});
