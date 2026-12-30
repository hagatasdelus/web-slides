import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";
import { activePage, openPresenter } from "./helpers.ts";
import { speechLog, stubSpeech } from "./tts-fakes.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

const action = (page: Page, name: string) =>
  page.locator(`.mobile-actions [data-action="${name}"]`);

test("keeps the action bar hidden on desktop windows, including narrow ones", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/2/");

  await expect(page.locator(".mobile-actions")).toHaveCount(1);
  await expect(page.locator(".mobile-actions")).toBeHidden();
  for (const name of ["telop", "speech"] as const) {
    await expect(action(page, name)).toHaveCount(1);
    await expect(action(page, name)).toBeHidden();
  }
  await expect(action(page, "light-table")).toHaveCount(0);
  await expect(action(page, "help")).toHaveCount(0);

  await page.setViewportSize(portrait);
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
  await expect(page.locator(".mobile-actions")).toBeHidden();
});

test.describe("on a phone in portrait", () => {
  test.use({ viewport: portrait, hasTouch: true, isMobile: true });

  test("draws monospace controls with translucent backgrounds and an accent outline", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPresenter(page, "/demo/2/");

    const styles = await page
      .locator(".mobile-actions button, .vertical-toggle")
      .evaluateAll((buttons) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--accent)";
        document.body.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();

        const alphaOf = (color: string) => {
          const slash = /\/\s*([\d.]+)\)/.exec(color);
          if (slash !== null) {
            return Number(slash[1]);
          }
          const rgba = /rgba\([^)]*,\s*([\d.]+)\)/.exec(color);
          return rgba === null ? 1 : Number(rgba[1]);
        };

        return buttons.map((button) => {
          const style = getComputedStyle(button);
          return {
            pressed: button.getAttribute("aria-pressed") === "true",
            family: style.fontFamily,
            backgroundAlpha: alphaOf(style.backgroundColor),
            backdropFilter: style.backdropFilter,
            borderRadius: style.borderRadius,
            borderWidth: Number.parseFloat(style.borderWidth),
            border: style.borderColor,
            accent,
          };
        });
      });

    expect(styles).toHaveLength(3);
    for (const style of styles) {
      expect(style.family).toContain("SF Mono Square");
      expect(style.backdropFilter).toBe("none");
      expect(style.borderRadius).toBe("999px");
    }

    const pressed = styles.filter((style) => style.pressed);
    expect(pressed).toHaveLength(2);
    for (const style of pressed) {
      expect(style.border).toBe(style.accent);
      expect(style.borderWidth).toBe(1);
      expect(style.backgroundAlpha).toBeLessThan(0.6);
    }
  });

  test("keeps every control the same size across labels and modes without clipping", async ({
    page,
  }) => {
    await openPresenter(page, "/demo/2/");
    const controls = page.locator(".mobile-actions button, .vertical-toggle");
    const initial = await controls.evaluateAll((buttons) =>
      buttons.map((button) => ({
        width: Math.round(button.getBoundingClientRect().width),
        height: Math.round(button.getBoundingClientRect().height),
        fits: button.scrollWidth <= button.clientWidth,
      })),
    );
    expect(initial).toHaveLength(3);
    expect(new Set(initial.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    expect(initial.every(({ fits }) => fits)).toBe(true);

    await page.locator(".vertical-toggle").click();
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");
    const toggled = await controls.evaluateAll((buttons) =>
      buttons.map((button) => ({
        width: Math.round(button.getBoundingClientRect().width),
        height: Math.round(button.getBoundingClientRect().height),
        fits: button.scrollWidth <= button.clientWidth,
      })),
    );
    expect(new Set(toggled.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    expect(toggled).toEqual(initial);
  });

  test("keeps the action bar visible in vertical mode and toggles the telop", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator(".mobile-actions")).toBeVisible();
    await expect(action(page, "telop")).toBeVisible();
    await expect(action(page, "speech")).toBeVisible();
    await expect(action(page, "light-table")).toHaveCount(0);
    await expect(action(page, "help")).toHaveCount(0);
    await expect(action(page, "telop")).toHaveText("telop");
    await expect(action(page, "speech")).toHaveText("speech");
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");

    await expect(page.locator(".vertical-toggle")).toHaveText("Scroll");
    await page.locator(".vertical-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");
    await expect(page.locator(".telop")).toBeVisible();

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeHidden();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });
});

test.describe("on a phone in landscape", () => {
  test.use({ viewport: landscape, hasTouch: true, isMobile: true });

  test("toggles the telop from the action bar like t", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeHidden();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await page.keyboard.press("t");
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });

  test("starts and stops the reading from the action bar like v", async ({ page }) => {
    await stubSpeech(page);
    await openPresenter(page, "/demo/2/");

    await action(page, "speech").click();
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");
    await expect
      .poll(async () =>
        (await speechLog(page)).spoken.some((line) =>
          line.includes("ブラウザでそのまま発表できます"),
        ),
      )
      .toBe(true);
    expect(await activePage(page)).toBe(2);

    await action(page, "speech").click();
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
    expect(await activePage(page)).toBe(2);

    await page.keyboard.press("v");
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });

  test("keeps the light table and help keyboard-only", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator(".mobile-actions button")).toHaveCount(2);
    await expect(action(page, "light-table")).toHaveCount(0);
    await expect(action(page, "help")).toHaveCount(0);
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toHaveCount(0);

    await page.keyboard.press("?");
    await expect(page.locator("dialog.help")).toBeVisible();
    await page.keyboard.press("?");
    await expect(page.locator("dialog.help")).toBeHidden();
  });

  test("omits the telop button on a deck without the telop flag", async ({ page }) => {
    await page.route("**/demo/**", async (route) => {
      if (route.request().resourceType() !== "document") {
        return route.fallback();
      }

      const response = await route.fetch();
      const body = (await response.text()).replace('data-telop="true"', 'data-telop="false"');
      await route.fulfill({ response, body });
    });
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-telop", "false");
    await expect(action(page, "telop")).toHaveCount(0);
    await expect(action(page, "speech")).toBeVisible();
    await expect(action(page, "light-table")).toHaveCount(0);
    await expect(action(page, "help")).toHaveCount(0);
  });
});
