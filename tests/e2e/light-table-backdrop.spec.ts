import { expect, test } from "./fixtures.ts";

type OverlayMetrics = {
  theme: string | undefined;
  bgVar: string;
  backgroundColor: string;
  backdropFilter: string;
  overlayAlpha: number;
  underlyingVisibleFraction: number;
};

const readOverlay = async (page: import("@playwright/test").Page, theme: "light" | "dark") => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/3/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  await page.evaluate((theme) => {
    document.documentElement.dataset.theme = theme;
  }, theme);
  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();

  return page.evaluate((): OverlayMetrics => {
    const overlay = document.querySelector<HTMLElement>(".light-table");
    if (overlay === null) {
      throw new Error("light table is not open");
    }

    const style = getComputedStyle(overlay);
    const slashAlpha = /\/\s*([\d.]+)\)/.exec(style.backgroundColor);
    const rgbaAlpha = /rgba\([^)]*,\s*([\d.]+)\)/.exec(style.backgroundColor);
    const alpha = Number((slashAlpha ?? rgbaAlpha)?.[1] ?? 1);

    return {
      theme: document.documentElement.dataset.theme,
      bgVar: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
      backgroundColor: style.backgroundColor,
      backdropFilter: style.backdropFilter,
      overlayAlpha: alpha,
      underlyingVisibleFraction: Number((1 - alpha).toFixed(2)),
    };
  });
};

test("shows the current slide through the light table in both themes", async ({ page }) => {
  for (const item of [
    { theme: "light" as const, bg: "#fafafa" },
    { theme: "dark" as const, bg: "#101014" },
  ]) {
    const metrics = await readOverlay(page, item.theme);

    expect(metrics.theme).toBe(item.theme);
    expect(metrics.bgVar).toBe(item.bg);
    expect(metrics.overlayAlpha).toBeLessThan(0.94);
    expect(metrics.overlayAlpha).toBeLessThanOrEqual(0.75);
    expect(metrics.underlyingVisibleFraction).toBeGreaterThan(0.06);
    expect(metrics.underlyingVisibleFraction).toBeGreaterThanOrEqual(0.25);
  }
});

test("uses the same transparency without backdrop blur in both themes", async ({ page }) => {
  const light = await readOverlay(page, "light");
  await page.keyboard.press("Escape");
  const dark = await readOverlay(page, "dark");

  expect(light.overlayAlpha).toBe(dark.overlayAlpha);
  expect(light.backdropFilter).toBe("none");
  expect(dark.backdropFilter).toBe("none");
});
