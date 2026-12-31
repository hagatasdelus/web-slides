import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

const touch = async (page: Page, type: "pointerdown" | "pointerup", x: number, y: number) => {
  await page.evaluate(
    ({ type, x, y }) => {
      document.querySelector(".deck")?.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: "touch",
          clientX: x,
          clientY: y,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { type, x, y },
  );
};

test("keeps a narrow desktop window in horizontal slides", async ({ page }) => {
  await page.setViewportSize(portrait);
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
  await expect(page.locator(".vertical-toggle")).toBeHidden();

  const metrics = await page.evaluate(() => {
    const root = document.documentElement;
    const stage = document.querySelector<HTMLElement>(".stage");
    const deck = document.querySelector<HTMLElement>(".deck");
    const hud = document.querySelector<HTMLElement>(".hud");
    if (stage === null || deck === null || hud === null) {
      throw new Error("the presentation chrome is missing");
    }
    return {
      stagePosition: getComputedStyle(stage).position,
      deckDisplay: getComputedStyle(deck).display,
      hudDisplay: getComputedStyle(hud).display,
      pageScrollable: root.scrollHeight > root.clientHeight,
    };
  });

  expect(metrics.stagePosition).toBe("fixed");
  expect(metrics.deckDisplay).toBe("block");
  expect(metrics.hudDisplay).toBe("flex");
  expect(metrics.pageScrollable).toBe(false);
});

test.describe("on a phone in portrait", () => {
  test.use({ viewport: portrait, hasTouch: true, isMobile: true });

  test("starts vertical and labels the toggle with the current mode", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    const toggle = page.locator(".vertical-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText("Scroll");
    await expect(toggle).toHaveAttribute("aria-label", "Scroll から Slide に切り替える");
    await expect(toggle).not.toHaveAttribute("aria-pressed");
  });

  test("activates the toggle with Space without changing the page", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".vertical-toggle");
    await toggle.focus();
    await page.keyboard.press("Space");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(toggle).toHaveText("Slide");
    await expect(toggle).toHaveAttribute("aria-label", "Slide から Scroll に切り替える");
    await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  });

  test("activates the toggle with Enter without changing the page", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".vertical-toggle");
    await toggle.focus();
    await page.keyboard.press("Enter");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(toggle).toHaveText("Slide");
    await expect(toggle).toHaveAttribute("aria-label", "Slide から Scroll に切り替える");
    await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  });

  test("does not pair g across a toggle activation", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".vertical-toggle");
    await toggle.focus();
    await page.keyboard.press("g");
    await page.keyboard.press("Space");
    await page.keyboard.press("g");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  });

  test("does not pair g across a toggle click", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".stage > .vertical-toggle");
    await toggle.focus();
    await page.keyboard.press("g");
    await toggle.click();
    await page.keyboard.press("g");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  });

  test("keeps navigation keys working while the toggle has focus", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    await page.locator(".vertical-toggle").focus();
    await page.keyboard.press("ArrowRight");

    await expect(page.locator(".deck")).toHaveAttribute("data-page", "3");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
  });

  test("binds the toggle in the chrome, not a marker inside slide content", async ({ page }) => {
    await page.route("**/demo/2/", async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      await route.fulfill({
        response,
        body: html.replace(
          /<div class="deck"[^>]*>/,
          (tag) =>
            `${tag}<div class="stage"><button class="vertical-toggle" data-vertical-toggle>decoy</button></div>`,
        ),
      });
    });
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const real = page.locator("body > main.stage > .vertical-toggle");
    const decoy = page.locator(".deck .vertical-toggle");
    await expect(decoy).toHaveCount(1);
    await expect(real).toHaveText("Scroll");
    await expect(real).toHaveAttribute("aria-label", "Scroll から Slide に切り替える");
    await expect(decoy).not.toHaveAttribute("aria-label");

    await decoy.focus();
    await page.keyboard.press("Space");
    await expect(page.locator(".deck")).toHaveAttribute("data-page", "3");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

    await real.click();

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(real).toHaveText("Slide");
    await expect(real).toHaveAttribute("aria-label", "Slide から Scroll に切り替える");
  });

  test("ignores a touch that began before switching to horizontal", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".vertical-toggle");
    await touch(page, "pointerdown", 320, 400);
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await touch(page, "pointerup", 320, 400);

    await expect(page.locator(".deck")).toHaveAttribute("data-page", "2");
  });

  test("keeps a horizontal touch when rotation does not change the mode", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    await page.locator(".stage > .vertical-toggle").click();
    await touch(page, "pointerdown", 700, 200);
    const rotated = page.evaluate(() => {
      const { promise, resolve } = Promise.withResolvers<void>();
      matchMedia("(orientation: portrait)").addEventListener("change", () => resolve(), {
        once: true,
      });
      return promise;
    });
    await page.setViewportSize(landscape);
    await rotated;
    await touch(page, "pointerup", 700, 200);

    await expect.poll(() => activePage(page)).toBe(3);
  });

  test("switches to horizontal slides and pages by tapping", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    const toggle = page.locator(".vertical-toggle");
    const colors = () =>
      toggle.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          background: style.backgroundColor,
          border: style.borderColor,
          color: style.color,
        };
      });
    const pressed = await colors();

    await toggle.click();

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(toggle).toHaveText("Slide");
    await expect(toggle).toHaveAttribute("aria-label", "Slide から Scroll に切り替える");
    const released = await colors();
    expect(released).toEqual(pressed);
    await expect(page.locator(".hud")).toBeVisible();
    await expect(page.locator(".slide:not(.active)").first()).toBeHidden();

    await page.touchscreen.tap(320, 400);
    await expect.poll(() => activePage(page)).toBe(3);
    await page.touchscreen.tap(70, 400);
    await expect.poll(() => activePage(page)).toBe(2);

    await touch(page, "pointerdown", 700, 200);
    await touch(page, "pointerup", 200, 200);
    await expect.poll(() => activePage(page)).toBe(3);
    await touch(page, "pointerdown", 200, 200);
    await touch(page, "pointerup", 700, 200);
    await expect.poll(() => activePage(page)).toBe(2);

    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(toggle).toHaveText("Scroll");
    await expect(toggle).toHaveAttribute("aria-label", "Scroll から Slide に切り替える");
    await expect(page.locator(".slide:not(.active)").first()).toBeVisible();
  });
});

test.describe("on a phone in landscape", () => {
  test.use({ viewport: landscape, hasTouch: true, isMobile: true });

  test("stays horizontal without the toggle", async ({ page }) => {
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".vertical-toggle")).toBeHidden();

    await page.touchscreen.tap(700, 200);
    await expect.poll(() => activePage(page)).toBe(3);
  });
});
