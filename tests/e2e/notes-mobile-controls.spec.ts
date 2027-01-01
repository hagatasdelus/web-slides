import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";
import { stubAudio, stubSpeech } from "./tts-fakes.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

const action = (page: Page, name: string) =>
  page.locator(`.notes-footer [data-notes-action="${name}"]`);

const openNotes = async (page: Page, number: number, deck = "demo") => {
  await page.goto(`/${deck}/notes/${number}/`);
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
};

const expectOnPage = async (page: Page, number: number, total = 8) => {
  await expect(page).toHaveURL(new RegExp(`/demo/notes/${number}/$`));
  await expect(page.locator(".notes")).toHaveAttribute("data-page", String(number));
  await expect(page.locator(".notes-footer [data-counter]")).toHaveText(`${number} / ${total}`);
};

const measureFooterLayout = (page: Page) =>
  page.evaluate(() => {
    const footer = document.querySelector<HTMLElement>(".notes-footer")!;
    const footerBox = footer.getBoundingClientRect();
    const footerStyle = getComputedStyle(footer);
    const bodyStyle = getComputedStyle(document.body);
    const buttons = [...document.querySelectorAll<HTMLElement>("[data-notes-action]")].map(
      (button) => {
        const box = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        return {
          name: button.dataset.notesAction ?? "",
          group: button.dataset.notesGroup ?? "",
          label: button.getAttribute("aria-label") ?? "",
          text: button.textContent?.trim() ?? "",
          width: box.width,
          height: box.height,
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          center: (box.top + box.bottom) / 2,
          borderColor: style.borderTopColor,
        };
      },
    );
    const counter = document
      .querySelector<HTMLElement>(".notes-footer [data-counter]")!
      .getBoundingClientRect();
    const timer = document
      .querySelector<HTMLElement>(".notes-footer [data-timer]")!
      .getBoundingClientRect();
    const nextPreview = document
      .querySelector<HTMLElement>(".notes-group:not([hidden]) .notes-preview-next")!
      .getBoundingClientRect();
    const nextOverlay = document
      .querySelector<HTMLElement>(".notes-group:not([hidden]) .notes-next-tap")!
      .getBoundingClientRect();
    return {
      footerLeft: footerBox.left,
      footerRight: footerBox.right,
      footerHeight: footerBox.height,
      footerBorderWidth: Number.parseFloat(footerStyle.borderTopWidth),
      footerHasSurface:
        footerStyle.backgroundColor !== bodyStyle.backgroundColor ||
        footerStyle.backgroundImage !== "none",
      footerScrollWidth: footer.scrollWidth,
      footerClientWidth: footer.clientWidth,
      rowSpread:
        Math.max(...buttons.map(({ top }) => top)) - Math.min(...buttons.map(({ top }) => top)),
      counterCenter: (counter.top + counter.bottom) / 2,
      timerCenter: (timer.top + timer.bottom) / 2,
      overlayMatchesPreview:
        Math.abs(nextOverlay.left - nextPreview.left) <= 0.5 &&
        Math.abs(nextOverlay.right - nextPreview.right) <= 0.5 &&
        Math.abs(nextOverlay.top - nextPreview.top) <= 0.5 &&
        Math.abs(nextOverlay.bottom - nextPreview.bottom) <= 0.5,
      buttons,
    };
  });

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
  for (const name of ["telop", "speech", "previous", "next"] as const) {
    await expect(action(page, name)).toBeHidden();
  }
  await expect(page.locator(".notes-footer [data-counter]")).toBeVisible();
  await expect(page.locator(".notes-footer [data-timer]")).toBeVisible();
  await expect(page.locator(".notes-group:not([hidden]) .notes-next-tap")).toBeHidden();
  await expect(page.locator(".notes-group:not([hidden]) .notes-next-cue")).toHaveCount(0);
  await page
    .locator(".notes-group:not([hidden]) .notes-preview-next")
    .click({ position: { x: 10, y: 10 } });
  await expectOnPage(page, 2);
});

test.describe("on a narrow portrait phone", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test("keeps all four footer controls inside the dock", async ({ page }) => {
    await openNotes(page, 2, "long-demo");

    const metrics = await measureFooterLayout(page);

    expect(metrics.buttons).toHaveLength(4);
    expect(metrics.footerScrollWidth).toBe(metrics.footerClientWidth);
    for (const button of metrics.buttons) {
      expect(button.width).toBeGreaterThanOrEqual(36);
      expect(button.height).toBeGreaterThanOrEqual(36);
      expect(button.left).toBeGreaterThanOrEqual(metrics.footerLeft);
      expect(button.right).toBeLessThanOrEqual(
        metrics.footerRight - metrics.footerBorderWidth + 0.5,
      );
    }
  });
});

for (const [orientation, viewport] of [
  ["portrait", portrait],
  ["landscape", landscape],
] as const) {
  test.describe(`on a phone in ${orientation}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("lays the four grouped controls in a studio console dock with touch-sized targets", async ({
      page,
    }) => {
      await openNotes(page, 2);

      await expect(page.locator(".notes-actions")).toBeVisible();
      const metrics = await measureFooterLayout(page);

      expect(metrics.buttons.map(({ name }) => name)).toEqual([
        "telop",
        "speech",
        "previous",
        "next",
      ]);
      expect(metrics.buttons.map(({ label }) => label)).toEqual([
        "テロップの表示切替",
        "読み上げの開始と停止",
        "前のページ",
        "次のページ",
      ]);
      expect(metrics.buttons.map(({ text }) => text)).toEqual(["", "", "", ""]);
      for (const button of metrics.buttons) {
        expect(button.width).toBeGreaterThanOrEqual(36);
        expect(button.height).toBeGreaterThanOrEqual(36);
        expect(Math.abs(button.width - button.height)).toBeLessThanOrEqual(2);
        expect(Math.abs(button.center - metrics.counterCenter)).toBeLessThanOrEqual(10);
        expect(Math.abs(button.center - metrics.timerCenter)).toBeLessThanOrEqual(10);
      }

      const [telop, speech, previous, next] = metrics.buttons;
      expect(previous!.left - speech!.right).toBeGreaterThan(speech!.left - telop!.right + 2);
      expect(next!.borderColor).not.toBe(previous!.borderColor);
      expect(metrics.footerBorderWidth).toBeGreaterThanOrEqual(1);
      expect(metrics.footerHasSurface).toBe(true);
      expect(metrics.rowSpread).toBeLessThanOrEqual(4);
      expect(metrics.footerHeight).toBeLessThanOrEqual(64);
      expect(metrics.footerScrollWidth).toBe(metrics.footerClientWidth);
      for (const button of metrics.buttons) {
        expect(button.left).toBeGreaterThanOrEqual(metrics.footerLeft);
        expect(button.right).toBeLessThanOrEqual(
          metrics.footerRight - metrics.footerBorderWidth + 0.5,
        );
      }
      await expect(page.locator(".notes-group:not([hidden]) .notes-next-cue")).toHaveCount(0);
      await expect(page.locator(".notes-group:not([hidden]) .notes-next-tap")).toBeVisible();
      expect(metrics.overlayMatchesPreview).toBe(true);
    });

    test("moves pages with the footer controls", async ({ page }) => {
      await openNotes(page, 2);

      await action(page, "next").tap();
      await expectOnPage(page, 3);

      await action(page, "previous").tap();
      await expectOnPage(page, 2);
    });

    test("disables the footer controls at the deck edges", async ({ page }) => {
      await openNotes(page, 1);
      await expect(action(page, "previous")).toBeDisabled();
      await expect(action(page, "next")).toBeEnabled();

      await openNotes(page, 8);
      await expect(action(page, "previous")).toBeEnabled();
      await expect(action(page, "next")).toBeDisabled();
    });

    test("advances only when tapping the Next preview", async ({ page }) => {
      await openNotes(page, 2);
      await expect(page.locator(".notes-group:not([hidden]) .notes-next-cue")).toHaveCount(0);

      const frame = page.locator(".notes-group:not([hidden]) .notes-next .notes-frame");
      const frameBox = await frame.boundingBox();
      if (frameBox === null) {
        throw new Error("the Next frame was not laid out");
      }
      await page.touchscreen.tap(frameBox.x + 2, frameBox.y + frameBox.height / 2);
      await expectOnPage(page, 2);

      const preview = page.locator(".notes-group:not([hidden]) .notes-preview-next");
      const box = await preview.boundingBox();
      if (box === null) {
        throw new Error("the Next preview was not laid out");
      }

      await page.touchscreen.tap(box.x + box.width - 8, box.y + box.height - 8);

      await expectOnPage(page, 3);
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
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");

      await action(page, "telop").tap();
      await expect(audiencePage.locator(".telop")).toBeHidden();
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
      await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);
      const telopOffBorder = await action(page, "telop").evaluate(
        (button) => getComputedStyle(button).borderTopColor,
      );

      await action(page, "telop").tap();
      await expect(audiencePage.locator(".telop")).toBeVisible();
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
      await expect
        .poll(() =>
          action(page, "telop").evaluate((button) => getComputedStyle(button).borderTopColor),
        )
        .not.toBe(telopOffBorder);

      await action(page, "speech").tap();
      await expect(audiencePage.locator(".deck")).toHaveAttribute("data-speaking", "true");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);

      await action(page, "speech").tap();
      await expect(audiencePage.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
      await audiencePage.close();
    });

    test("activates a focused footer button with Space instead of advancing the page", async ({
      page,
      context,
    }) => {
      const audiencePage = await twoWindows(context, page);
      await expect(audiencePage.locator(".telop")).toBeVisible();

      await action(page, "telop").focus();
      await page.keyboard.press("Space");
      await expect(audiencePage.locator(".telop")).toBeHidden();
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
      await expectOnPage(page, 2);

      await action(page, "previous").focus();
      await page.keyboard.press("Space");
      await expectOnPage(page, 1);

      await audiencePage.close();
    });
  });
}
