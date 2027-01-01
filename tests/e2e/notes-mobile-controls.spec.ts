import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { stubAudio, stubSpeech } from "./tts-fakes.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

const action = (page: Page, name: string) =>
  page.locator(`.notes-footer [data-notes-action="${name}"]`);

const openNotes = async (page: Page, number: number) => {
  await page.goto(`/demo/notes/${number}/`);
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
};

const twoWindows = async (context: BrowserContext, page: Page): Promise<Page> => {
  const audienceWindow = await context.newPage();
  await stubSpeech(audienceWindow);
  await stubAudio(audienceWindow);
  await openPresenter(audienceWindow, "/demo/2/");
  const toggle = audienceWindow.locator(".vertical-toggle");
  if (await toggle.isVisible()) {
    await toggle.click();
  }
  await openNotes(page, 2);
  await page.bringToFront();
  return audienceWindow;
};

test("keeps the notes footer controls hidden on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openNotes(page, 2);

  await expect(page.locator(".notes-actions")).toBeHidden();
  for (const name of ["previous", "telop", "speech", "next"] as const) {
    await expect(action(page, name)).toBeHidden();
  }
  await expect(page.locator(".notes-footer [data-counter]")).toBeVisible();
  await expect(page.locator(".notes-footer [data-timer]")).toBeVisible();
});

for (const [orientation, viewport] of [
  ["portrait", portrait],
  ["landscape", landscape],
] as const) {
  test.describe(`on a phone in ${orientation}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("lays the four controls on one footer row with touch-sized targets", async ({ page }) => {
      await openNotes(page, 2);

      await expect(page.locator(".notes-actions")).toBeVisible();
      const metrics = await page.evaluate(() => {
        const footer = document.querySelector<HTMLElement>(".notes-footer")!;
        const footerBox = footer.getBoundingClientRect();
        const buttons = [...document.querySelectorAll<HTMLElement>("[data-notes-action]")].map(
          (button) => {
            const box = button.getBoundingClientRect();
            return {
              name: button.dataset.notesAction ?? "",
              label: button.getAttribute("aria-label") ?? "",
              width: box.width,
              height: box.height,
              left: box.left,
              right: box.right,
              top: box.top,
              bottom: box.bottom,
              center: (box.top + box.bottom) / 2,
            };
          },
        );
        const counter = document
          .querySelector<HTMLElement>(".notes-footer [data-counter]")!
          .getBoundingClientRect();
        const timer = document
          .querySelector<HTMLElement>(".notes-footer [data-timer]")!
          .getBoundingClientRect();
        return {
          footerHeight: footerBox.height,
          footerScrollWidth: footer.scrollWidth,
          footerClientWidth: footer.clientWidth,
          rowSpread:
            Math.max(...buttons.map(({ top }) => top)) - Math.min(...buttons.map(({ top }) => top)),
          counterCenter: (counter.top + counter.bottom) / 2,
          timerCenter: (timer.top + timer.bottom) / 2,
          buttons,
        };
      });

      expect(metrics.buttons.map(({ name }) => name)).toEqual([
        "previous",
        "telop",
        "speech",
        "next",
      ]);
      expect(metrics.buttons.map(({ label }) => label)).toEqual([
        "前のページ",
        "テロップの表示切替",
        "読み上げの開始と停止",
        "次のページ",
      ]);
      for (const button of metrics.buttons) {
        expect(button.width).toBeGreaterThanOrEqual(36);
        expect(button.height).toBeGreaterThanOrEqual(36);
        expect(Math.abs(button.center - metrics.counterCenter)).toBeLessThanOrEqual(10);
        expect(Math.abs(button.center - metrics.timerCenter)).toBeLessThanOrEqual(10);
      }
      expect(metrics.rowSpread).toBeLessThanOrEqual(4);
      expect(metrics.footerHeight).toBeLessThanOrEqual(64);
      expect(metrics.footerScrollWidth).toBe(metrics.footerClientWidth);
    });

    test("moves pages with the footer controls", async ({ page }) => {
      await openNotes(page, 2);

      await action(page, "next").tap();
      await expect(page).toHaveURL(/\/demo\/notes\/3\/$/);
      await expect(page.locator(".notes")).toHaveAttribute("data-page", "3");
      await expect(page.locator(".notes-footer [data-counter]")).toHaveText("3 / 8");

      await action(page, "previous").tap();
      await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);
      await expect(page.locator(".notes")).toHaveAttribute("data-page", "2");
    });

    test("disables the footer controls at the deck edges", async ({ page }) => {
      await openNotes(page, 1);
      await expect(action(page, "previous")).toBeDisabled();
      await expect(action(page, "next")).toBeEnabled();

      await openNotes(page, 8);
      await expect(action(page, "previous")).toBeEnabled();
      await expect(action(page, "next")).toBeDisabled();
    });

    test("advances to the next page when tapping the Next preview", async ({ page }) => {
      await openNotes(page, 2);

      const preview = page.locator(".notes-group:not([hidden]) .notes-preview-next");
      const box = await preview.boundingBox();
      if (box === null) {
        throw new Error("the Next preview was not laid out");
      }

      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

      await expect(page).toHaveURL(/\/demo\/notes\/3\/$/);
      await expect(page.locator(".notes")).toHaveAttribute("data-page", "3");
      await expect(page.locator(".notes-footer [data-counter]")).toHaveText("3 / 8");
      await expect(page.locator(".notes-group:not([hidden]) .notes-preview-next")).toBeVisible();
      await expect(
        page.locator(".notes-group:not([hidden]) .notes-preview-next .slide"),
      ).toHaveAttribute("inert", "");
    });

    test("operates the audience telop and speech without leaving the notes page", async ({
      page,
      context,
    }) => {
      const audiencePage = await twoWindows(context, page);
      await expect(audiencePage.locator(".telop")).toBeVisible();

      await action(page, "telop").tap();
      await expect(audiencePage.locator(".telop")).toBeHidden();
      await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);

      await action(page, "telop").tap();
      await expect(audiencePage.locator(".telop")).toBeVisible();

      await action(page, "speech").tap();
      await expect(audiencePage.locator(".deck")).toHaveAttribute("data-speaking", "true");
      await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);

      await action(page, "speech").tap();
      await expect(audiencePage.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
      await audiencePage.close();
    });
  });
}
