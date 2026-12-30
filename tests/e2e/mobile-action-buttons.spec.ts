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

  test("draws sans-serif controls with translucent backgrounds and an accent outline", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPresenter(page, "/demo/2/");
    await expect(page.locator(".mobile-actions")).toBeHidden();
    await page.locator(".vertical-toggle").click();
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");
    await expect(page.locator(".mobile-actions")).toBeVisible();

    const styles = await page
      .locator(".mobile-actions button, .vertical-toggle")
      .evaluateAll((buttons) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--accent)";
        document.body.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();
        const bodyFamily = getComputedStyle(document.body).fontFamily;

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
            bodyFamily,
            weight: style.fontWeight,
            strokeWidth: style.getPropertyValue("-webkit-text-stroke-width"),
            letterSpacing: style.letterSpacing,
            paddingTop: style.paddingTop,
            paddingBottom: style.paddingBottom,
            paddingLeft: style.paddingLeft,
            paddingRight: style.paddingRight,
            backgroundAlpha: alphaOf(style.backgroundColor),
            backdropFilter: style.backdropFilter,
            borderRadius: style.borderRadius,
            borderWidth: Number.parseFloat(style.borderWidth),
            border: style.borderColor,
            color: style.color,
            accent,
          };
        });
      });

    expect(styles).toHaveLength(3);
    for (const style of styles) {
      expect(style.family).toBe(style.bodyFamily);
      expect(style.weight).toBe("600");
      expect(style.strokeWidth).toBe("0px");
      expect(style.letterSpacing).toBe("normal");
      expect(style.paddingTop).toBe("4px");
      expect(style.paddingBottom).toBe("4px");
      expect(style.paddingLeft).toBe("8px");
      expect(style.paddingRight).toBe("8px");
      expect(style.backdropFilter).toBe("none");
      expect(style.borderRadius).toBe("999px");
      expect(style.backgroundAlpha).toBeLessThan(1);
    }

    const pressed = styles.filter((style) => style.pressed);
    expect(pressed).toHaveLength(1);
    for (const style of pressed) {
      expect(style.border).toBe(style.accent);
      expect(style.color).toBe(style.accent);
      expect(style.borderWidth).toBe(1);
      expect(style.backgroundAlpha).toBeLessThan(0.6);
    }
  });

  test("keeps every control the same size across labels and modes without clipping", async ({
    page,
  }) => {
    await openPresenter(page, "/demo/2/");
    const controls = page.locator(".mobile-actions button, .vertical-toggle");
    const measure = () =>
      controls.evaluateAll((buttons) =>
        buttons
          .filter((button) => button.getClientRects().length > 0)
          .map((button) => ({
            text: button.textContent?.trim() ?? "",
            width: Math.round(button.getBoundingClientRect().width),
            height: Math.round(button.getBoundingClientRect().height),
            fits: button.scrollWidth <= button.clientWidth,
          })),
      );

    const vertical = await measure();
    expect(vertical.map(({ text }) => text)).toEqual(["Scroll"]);

    await page.locator(".vertical-toggle").click();
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");
    await expect(page.locator(".mobile-actions")).toBeVisible();
    const slide = await measure();
    const all = [...vertical, ...slide];
    expect(all.map(({ text }) => text).sort()).toEqual(["Scroll", "Slide", "Speech", "Telop"]);
    expect(new Set(all.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    expect(all.every(({ fits }) => fits)).toBe(true);
    expect(all.every(({ width, height }) => width === 64 && height === 28)).toBe(true);
  });

  test("places the mode toggle to the left of the action buttons at the bottom left", async ({
    page,
  }) => {
    await openPresenter(page, "/demo/2/");
    await expect(page.locator(".mobile-actions")).toBeHidden();
    const toggle = page.locator(".vertical-toggle");
    const scrollBox = await toggle.boundingBox();
    if (scrollBox === null) {
      throw new Error("expected the mode toggle to be laid out");
    }

    expect(scrollBox.x).toBeLessThan(32);
    expect(scrollBox.y).toBeGreaterThan(portrait.height / 2);

    await toggle.click();
    await expect(toggle).toHaveText("Slide");
    await expect(page.locator(".mobile-actions")).toBeVisible();
    const slideBox = await toggle.boundingBox();
    const telopBox = await action(page, "telop").boundingBox();
    const speechBox = await action(page, "speech").boundingBox();
    if (slideBox === null || telopBox === null || speechBox === null) {
      throw new Error("expected the mobile controls to be laid out");
    }

    expect(Math.abs(slideBox.y - telopBox.y)).toBeLessThanOrEqual(1);
    expect(slideBox.x + slideBox.width).toBeLessThan(telopBox.x);
    expect(telopBox.x + telopBox.width).toBeLessThan(speechBox.x);
    expect(slideBox.x).toBeLessThan(32);
    expect(slideBox.y).toBeGreaterThan(portrait.height / 2);
  });

  test("tabs through the controls in their visual order", async ({ page }) => {
    await openPresenter(page, "/demo/2/");
    const toggle = page.locator(".vertical-toggle");
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveText("Slide");
    await expect(page.locator(".mobile-actions")).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(action(page, "telop")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(action(page, "speech")).toBeFocused();
  });

  test("keeps the mode toggle neutral with white text in both modes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPresenter(page, "/demo/2/");
    const toggle = page.locator(".vertical-toggle");
    const colors = () =>
      toggle.evaluate((button) => {
        const probe = document.createElement("span");
        document.body.append(probe);
        probe.style.color = "var(--accent)";
        const accent = getComputedStyle(probe).color;
        probe.style.color = "var(--fg)";
        const foreground = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(button);
        return {
          pressed: button.getAttribute("aria-pressed"),
          color: style.color,
          border: style.borderColor,
          background: style.backgroundColor,
          accent,
          foreground,
        };
      });

    const scroll = await colors();
    expect(scroll.pressed).toBeNull();
    expect(scroll.color).toBe(scroll.foreground);
    expect(scroll.border).not.toBe(scroll.accent);

    await toggle.click();
    await expect(toggle).toHaveText("Slide");
    const slide = await colors();
    expect(slide.pressed).toBeNull();
    expect(slide.color).toBe(slide.foreground);
    expect(slide.border).toBe(scroll.border);
    expect(slide.background).toBe(scroll.background);
  });

  test("hides the action bar in vertical mode and shows it after switching to slides", async ({
    page,
  }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator(".mobile-actions")).toBeHidden();
    await expect(action(page, "telop")).toBeHidden();
    await expect(action(page, "speech")).toBeHidden();
    await expect(action(page, "telop")).toHaveText("Telop");
    await expect(action(page, "speech")).toHaveText("Speech");
    await expect(page.locator(".vertical-toggle")).toHaveText("Scroll");
    await expect(page.locator(".vertical-toggle")).toHaveAttribute(
      "aria-label",
      "Scroll から Slide に切り替える",
    );

    await page.locator(".vertical-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".vertical-toggle")).toHaveText("Slide");
    await expect(page.locator(".vertical-toggle")).toHaveAttribute(
      "aria-label",
      "Slide から Scroll に切り替える",
    );
    await expect(page.locator(".mobile-actions")).toBeVisible();
    await expect(action(page, "telop")).toBeVisible();
    await expect(action(page, "speech")).toBeVisible();
    await expect(action(page, "telop")).toHaveText("Telop");
    await expect(action(page, "speech")).toHaveText("Speech");
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".telop")).toBeVisible();

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeHidden();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);

    await page.locator(".vertical-toggle").click();
    await expect(page.locator(".vertical-toggle")).toHaveText("Scroll");
    await expect(page.locator(".vertical-toggle")).toHaveAttribute(
      "aria-label",
      "Scroll から Slide に切り替える",
    );
    await expect(page.locator(".mobile-actions")).toBeHidden();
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

  test("restores focus to the action button after closing the light table", async ({ page }) => {
    await openPresenter(page, "/demo/2/");
    const telop = action(page, "telop");
    await telop.focus();
    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    await expect(telop).toBeDisabled();

    await page.keyboard.press("Escape");
    await expect(page.locator(".light-table")).toHaveCount(0);
    await expect(telop).toBeEnabled();
    await expect(telop).toBeFocused();
  });

  test("keeps the light table above the action bar", async ({ page }) => {
    await openPresenter(page, "/demo/2/");
    const box = await action(page, "telop").boundingBox();
    if (box === null) {
      throw new Error("expected the telop button to be laid out");
    }

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    const topmost = await page.evaluate(
      ({ x, y }) => {
        const target = document.elementFromPoint(x, y);
        return {
          inLightTable: target?.closest(".light-table") !== null,
          inActions: target?.closest(".mobile-actions") !== null,
        };
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );

    expect(topmost.inLightTable).toBe(true);
    expect(topmost.inActions).toBe(false);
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
