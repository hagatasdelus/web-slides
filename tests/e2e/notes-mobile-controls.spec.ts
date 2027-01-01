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
  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter-current]")).toHaveText(String(number));
  await expect(page.locator(".notes-footer [data-counter-total]")).toHaveText(String(total));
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
      footerContentLeft:
        footerBox.left +
        Number.parseFloat(footerStyle.borderLeftWidth) +
        Number.parseFloat(footerStyle.paddingLeft),
      footerContentRight:
        footerBox.right -
        Number.parseFloat(footerStyle.borderRightWidth) -
        Number.parseFloat(footerStyle.paddingRight),
      counterLeft: counter.left,
      counterRight: counter.right,
      timerLeft: timer.left,
      timerRight: timer.right,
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

  const expectFooterContained = async (page: Page) => {
    const metrics = await measureFooterLayout(page);

    expect(metrics.buttons).toHaveLength(4);
    expect(metrics.footerScrollWidth).toBeLessThanOrEqual(metrics.footerClientWidth);
    expect(metrics.counterLeft).toBeGreaterThanOrEqual(metrics.footerContentLeft - 0.5);
    expect(metrics.timerLeft).toBeGreaterThanOrEqual(metrics.footerContentLeft - 0.5);
    for (const button of metrics.buttons) {
      expect(button.width).toBeGreaterThanOrEqual(36);
      expect(button.height).toBeGreaterThanOrEqual(36);
      expect(button.left).toBeGreaterThanOrEqual(metrics.footerContentLeft - 0.5);
      expect(button.right).toBeLessThanOrEqual(metrics.footerContentRight + 0.5);
    }
  };

  test("keeps all four footer controls inside the dock on multi-digit pages", async ({ page }) => {
    await openNotes(page, 2, "long-demo");
    await expectFooterContained(page);

    await openNotes(page, 50, "long-demo");
    await expect(page.locator(".notes-footer [data-counter-current]")).toHaveText("50");
    await expect(page.locator(".notes-footer [data-counter-total]")).toHaveText("51");
    await expectFooterContained(page);
  });

  test("keeps all four footer controls inside the dock with hour-long timers", async ({ page }) => {
    await page.goto("/long-demo/notes/50/");
    await page.evaluate(() => {
      localStorage.setItem(
        "slides:timer:long-demo",
        JSON.stringify({ startedAt: Date.now() - 3_725_000 }),
      );
    });
    await openNotes(page, 50, "long-demo");
    await expect(page.locator(".notes-footer [data-timer]")).toHaveText(/^1:02:\d\d$/);
    await expectFooterContained(page);

    await page.evaluate(() => {
      localStorage.setItem(
        "slides:timer:long-demo",
        JSON.stringify({ startedAt: Date.now() - 45_296_000 }),
      );
    });
    await page.reload();
    await expect(page.locator(".notes-footer [data-timer]")).toHaveText(/^12:34:\d\d$/);
    await expectFooterContained(page);
  });

  test("keeps all four footer controls inside the dock with three-digit counters", async ({
    page,
  }) => {
    await openNotes(page, 50, "long-demo");

    for (const { current, total } of [
      { current: "100", total: "128" },
      { current: "999", total: "1000" },
    ]) {
      for (const timerText of ["00:00", "1:00:00", "12:34:56"]) {
        await page.evaluate(
          ({ current, total, timer }) => {
            document.querySelector<HTMLElement>("[data-counter-current]")!.textContent = current;
            document.querySelector<HTMLElement>("[data-counter-total]")!.textContent = total;
            document.querySelector<HTMLElement>(".notes-timer")!.textContent = timer;
          },
          { current, total, timer: timerText },
        );
        await expectFooterContained(page);
      }
    }
  });
});

for (const { viewport, insets } of [
  { viewport: portrait, insets: { top: 47, left: 0, bottom: 34, right: 0 } },
  { viewport: { width: 375, height: 812 }, insets: { top: 47, left: 0, bottom: 34, right: 0 } },
  { viewport: { width: 320, height: 568 }, insets: { top: 0, left: 20, bottom: 34, right: 20 } },
  { viewport: landscape, insets: { top: 0, left: 44, bottom: 21, right: 44 } },
]) {
  test(`keeps the footer content inside the safe area at ${viewport.width}x${viewport.height}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
      await openNotes(page, 2);

      const layout = await page.evaluate(() => {
        const items = [
          ...document.querySelectorAll<HTMLElement>(
            ".notes-footer .notes-page-counter, .notes-footer .notes-timer, .notes-footer [data-notes-action]",
          ),
        ].map((element) => {
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, bottom: box.bottom };
        });
        return { items, width: innerWidth, height: innerHeight };
      });

      expect(layout.items).toHaveLength(6);
      for (const item of layout.items) {
        expect(item.bottom).toBeLessThanOrEqual(layout.height - insets.bottom + 0.5);
        expect(item.left).toBeGreaterThanOrEqual(insets.left - 0.5);
        expect(item.right).toBeLessThanOrEqual(layout.width - insets.right + 0.5);
      }
    } finally {
      await context.close();
    }
  });
}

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

    test("clears a pending g sequence when a footer control is clicked", async ({ page }) => {
      await openNotes(page, 2);
      await action(page, "telop").focus();

      const dataPage = await page.evaluate(() => {
        const target = document.activeElement as HTMLElement;
        target.dispatchEvent(new KeyboardEvent("keydown", { key: "g", bubbles: true }));
        (target as HTMLButtonElement).click();
        target.dispatchEvent(new KeyboardEvent("keydown", { key: "g", bubbles: true }));
        return document.querySelector(".notes")?.getAttribute("data-page");
      });

      expect(dataPage).toBe("2");
    });

    test("removes the shadow from disabled footer controls in the light theme", async ({
      page,
    }) => {
      await openNotes(page, 1);
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });

      await expect(action(page, "previous")).toBeDisabled();
      await expect(action(page, "previous")).toHaveCSS("box-shadow", "none");
      await expect(action(page, "telop")).not.toHaveCSS("box-shadow", "none");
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

    test("keeps toggle states in sync after reloading notes and when toggled on the audience", async ({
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

      await page.reload();
      await expect(page.locator('html[data-client="ready"]')).toBeAttached();
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");

      await audiencePage.bringToFront();
      await audiencePage.keyboard.press("v");
      await expect(audiencePage.locator(".deck")).toHaveAttribute("data-speaking", "true");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");

      await audiencePage.keyboard.press("t");
      await expect(audiencePage.locator(".telop")).toBeVisible();
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");

      await page.bringToFront();
      await action(page, "speech").tap();
      await expect(audiencePage.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
      await audiencePage.close();
    });

    test("ignores toggle state messages that are malformed or for another deck", async ({
      page,
    }) => {
      await openNotes(page, 2);
      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");

      await page.evaluate(() => {
        const channel = new BroadcastChannel("slides-toggles");
        channel.postMessage({ deck: "demo", state: { telop: false, speech: false } });
        channel.postMessage({ deck: "other", state: { telop: true, speech: true } });
        channel.postMessage({ deck: "demo", state: { telop: "yes", speech: true } });
        channel.postMessage(null);
        channel.close();
      });

      await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
      await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
    });
  });
}
