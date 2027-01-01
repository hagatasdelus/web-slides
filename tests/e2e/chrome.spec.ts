import type { Page } from "@playwright/test";

import { contrastRatio } from "../../app/lib/contrast.ts";
import { expect, test } from "./fixtures.ts";
import { openPresenter } from "./helpers.ts";

const rgbToHex = (value: string): string => {
  const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value.trim());
  if (match === null) {
    throw new Error(`unexpected color: ${value}`);
  }
  return `#${match
    .slice(1, 4)
    .map((channel) => Number(channel).toString(16).padStart(2, "0"))
    .join("")}`;
};

const hexToRgb = (hex: string): string => {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
};

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 844, height: 390 },
];

type Rgba = { r: number; g: number; b: number; a: number };

const parseColor = (value: string): Rgba | null => {
  const rgbMatch = /^rgba?\(([^)]+)\)$/i.exec(value.trim());
  if (rgbMatch !== null) {
    const parts = rgbMatch[1]!
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && !parts.slice(0, 3).some(Number.isNaN)) {
      return { r: parts[0]!, g: parts[1]!, b: parts[2]!, a: parts[3] ?? 1 };
    }
  }

  const srgbMatch = /^color\(srgb\s+([^)]+)\)$/i.exec(value.trim());
  if (srgbMatch !== null) {
    const parts = srgbMatch[1]!
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && !parts.slice(0, 3).some(Number.isNaN)) {
      return {
        r: Math.round(parts[0]! * 255),
        g: Math.round(parts[1]! * 255),
        b: Math.round(parts[2]! * 255),
        a: parts[3] ?? 1,
      };
    }
  }

  return null;
};

const blend = (foreground: Rgba, background: Rgba, alpha: number): Rgba => ({
  r: Math.round(foreground.r * alpha + background.r * (1 - alpha)),
  g: Math.round(foreground.g * alpha + background.g * (1 - alpha)),
  b: Math.round(foreground.b * alpha + background.b * (1 - alpha)),
  a: 1,
});

const luminance = ({ r, g, b }: Rgba): number => {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const rgbaContrastRatio = (first: Rgba, second: Rgba): number => {
  const a = luminance(first);
  const b = luminance(second);
  const [high, low] = a >= b ? [a, b] : [b, a];
  return (high + 0.05) / (low + 0.05);
};

const rotationAngle = (transform: string): number | null => {
  const match = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (match === null) {
    return null;
  }
  const values = match[1]!.split(",").map(Number);
  if (values.length < 2 || values.slice(0, 2).some(Number.isNaN)) {
    return null;
  }
  return Math.abs((Math.atan2(values[1]!, values[0]!) * 180) / Math.PI);
};

const hudSnapshot = (page: Page) =>
  page.evaluate(() => {
    const round = (value: number) => Math.round(value * 10) / 10;
    const hud = document.querySelector<HTMLElement>(".hud");
    const counter = hud?.querySelector<HTMLElement>(".hud-counter") ?? null;
    const current = hud?.querySelector<HTMLElement>(".hud-current") ?? null;
    const total = hud?.querySelector<HTMLElement>(".hud-total") ?? null;
    const timer = hud?.querySelector<HTMLElement>(".hud-timer") ?? null;
    const slide = document.querySelector<HTMLElement>(".slide.active");
    if (
      hud === null ||
      counter === null ||
      current === null ||
      total === null ||
      timer === null ||
      slide === null
    ) {
      throw new Error("the HUD or the active slide is missing");
    }

    const hudStyle = getComputedStyle(hud);
    const counterStyle = getComputedStyle(counter);
    const currentStyle = getComputedStyle(current);
    const totalStyle = getComputedStyle(total);
    const timerStyle = getComputedStyle(timer);
    const slideStyle = getComputedStyle(slide);
    const divider = getComputedStyle(total, "::before");
    const hudRect = hud.getBoundingClientRect();
    const counterRect = counter.getBoundingClientRect();
    const timerRect = timer.getBoundingClientRect();

    return {
      counterText: counter.textContent?.replace(/\s+/g, " ").trim() ?? "",
      currentText: current.textContent?.trim() ?? "",
      totalText: total.textContent?.trim() ?? "",
      timerText: timer.textContent?.trim() ?? "",
      gap: round(timerRect.top - counterRect.bottom),
      hudHeight: round(hudRect.height),
      counterWidth: round(counterRect.width),
      timerWidth: round(timerRect.width),
      display: hudStyle.display,
      opacity: Number(hudStyle.opacity),
      borderWidth: Number.parseFloat(hudStyle.borderTopWidth),
      borderRadius: Number.parseFloat(hudStyle.borderTopLeftRadius),
      counterLineHeight: Number.parseFloat(counterStyle.lineHeight),
      currentLineHeight: Number.parseFloat(currentStyle.lineHeight),
      currentFontFamily: currentStyle.fontFamily,
      fontSizes: {
        current: Number.parseFloat(currentStyle.fontSize),
        total: Number.parseFloat(totalStyle.fontSize),
        timer: Number.parseFloat(timerStyle.fontSize),
      },
      fontWeights: {
        current: Number(currentStyle.fontWeight),
        total: Number(totalStyle.fontWeight),
        timer: Number(timerStyle.fontWeight),
      },
      divider: {
        transform: divider.transform,
        width: Number.parseFloat(divider.width),
        height: Number.parseFloat(divider.height),
        backgroundColor: divider.backgroundColor,
      },
      totalBorderLeft: Number.parseFloat(totalStyle.borderLeftWidth),
      colors: {
        accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
        hudBackground: hudStyle.backgroundColor,
        slideBackground: slideStyle.backgroundColor,
        current: currentStyle.color,
        total: totalStyle.color,
        timer: timerStyle.color,
        currentOpacity: Number(currentStyle.opacity),
        totalOpacity: Number(totalStyle.opacity),
        timerOpacity: Number(timerStyle.opacity),
      },
    };
  });

type HudBackdrop = {
  opacity: number;
  colors: { hudBackground: string; slideBackground: string };
};

const hudContrast = (
  snapshot: HudBackdrop,
  color: string,
  elementOpacity: number,
): number | null => {
  const text = parseColor(color);
  const slide = parseColor(snapshot.colors.slideBackground);
  const hud = parseColor(snapshot.colors.hudBackground);
  if (text === null || slide === null || hud === null) {
    return null;
  }
  const backdrop = blend(hud, slide, hud.a * snapshot.opacity);
  const effective = blend(text, backdrop, text.a * snapshot.opacity * elementOpacity);
  return rgbaContrastRatio(effective, backdrop);
};

const notesSnapshot = (page: Page) =>
  page.evaluate(() => {
    const counter = document.querySelector<HTMLElement>(".notes-footer [data-counter]");
    const current = counter?.querySelector<HTMLElement>("[data-counter-current]") ?? null;
    const total = counter?.querySelector<HTMLElement>("[data-counter-total]") ?? null;
    const timer = document.querySelector<HTMLElement>(".notes-footer [data-timer]");
    if (counter === null || current === null || total === null || timer === null) {
      throw new Error("the notes footer counter or timer is missing");
    }

    const currentStyle = getComputedStyle(current);
    const totalStyle = getComputedStyle(total);
    const timerStyle = getComputedStyle(timer);
    const divider = getComputedStyle(total, "::before");

    return {
      background: getComputedStyle(document.body).backgroundColor,
      colors: {
        current: currentStyle.color,
        total: totalStyle.color,
        timer: timerStyle.color,
      },
      opacities: {
        current: Number(currentStyle.opacity),
        total: Number(totalStyle.opacity),
        timer: Number(timerStyle.opacity),
      },
      divider: {
        transform: divider.transform,
        width: Number.parseFloat(divider.width),
        height: Number.parseFloat(divider.height),
      },
    };
  });

const expectContrast = (label: string, ratio: number | null) => {
  expect(ratio, label).not.toBeNull();
  expect(ratio!, label).toBeGreaterThanOrEqual(4.5);
};

const expectDiagonalDivider = (divider: { transform: string; width: number; height: number }) => {
  const angle = rotationAngle(divider.transform);
  expect(angle).not.toBeNull();
  expect(angle!).toBeGreaterThanOrEqual(5);
  expect(angle!).toBeLessThanOrEqual(45);
  expect(divider.width).toBeGreaterThan(0);
  expect(divider.height).toBeGreaterThan(0);
};

test("keeps the chrome to the counter, the timer and the progress bar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  await expect(page.locator(".hud-current")).toHaveText("2");
  await expect(page.locator(".hud-total")).toHaveText("8");
  await expect(page.locator(".hud-counter")).not.toContainText("/");
  await expect(page.locator(".hud-counter .page-counter-sr")).toHaveText([
    "ページ目、全",
    "ページ",
  ]);
  await expect(page.locator(".hud-timer")).toBeVisible();
  await expect(page.locator(".hud").locator("a, button")).toHaveCount(0);
  await expect(page.locator("nav.controls")).toHaveCount(0);
  await expect(page.locator(".vertical-toggle")).toBeHidden();

  const metrics = await hudSnapshot(page);

  expect(metrics.display).toBe("grid");
  expect(metrics.opacity).toBe(1);
  expect(metrics.borderWidth).toBe(0);
  expect(metrics.borderRadius).toBe(0);
  expect(parseColor(metrics.colors.hudBackground)?.a).toBe(0);
  expect(metrics.counterText).not.toMatch(/[/／]/);
  expect(metrics.gap).toBeCloseTo(5.6, 1);
  expect(Math.abs(metrics.counterWidth - metrics.timerWidth)).toBeLessThanOrEqual(1);
  expect(metrics.hudHeight).toBeCloseTo(31.2, 1);
  expect(metrics.counterLineHeight).toBeCloseTo(12.8, 1);
  expect(metrics.currentLineHeight).toBeCloseTo(12.8, 1);
  expect(metrics.currentFontFamily).not.toContain("Toppan Bunkyu Midashi Gothic");
  expect(metrics.fontSizes.current).toBeCloseTo(12.8, 1);
  expect(metrics.fontSizes.total).toBeCloseTo(12.8, 1);
  expect(metrics.fontSizes.timer).toBeCloseTo(12.8, 1);
  expect(metrics.fontWeights.current).toBe(400);
  expect(metrics.fontWeights.total).toBe(400);
  expect(metrics.fontWeights.timer).toBe(400);
  expect(metrics.divider.width).toBeCloseTo(1, 1);
  expect(metrics.divider.height).toBeCloseTo(13.4, 1);
  expect(metrics.divider.backgroundColor).not.toBe("rgb(245, 158, 66)");
  expectDiagonalDivider(metrics.divider);
  expect(metrics.totalBorderLeft).toBe(0);
});

test("keeps the HUD width unchanged across page counts and decks", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    const startedAt = Date.now() + 600_000;
    localStorage.setItem("slides:timer:demo", JSON.stringify({ startedAt }));
    localStorage.setItem("slides:timer:long-demo", JSON.stringify({ startedAt }));
  });

  const cases = [
    { path: "/demo/2/", current: "2", total: "8" },
    { path: "/demo/8/", current: "8", total: "8" },
    { path: "/long-demo/2/", current: "2", total: "51" },
    { path: "/long-demo/51/", current: "51", total: "51" },
  ];
  const snapshots = [];
  for (const entry of cases) {
    await page.goto(entry.path);
    await expect(page.locator(".hud-current")).toHaveText(entry.current);
    await expect(page.locator(".hud-total")).toHaveText(entry.total);
    snapshots.push(await hudSnapshot(page));
  }

  const counterWidths = snapshots.map((snapshot) => snapshot.counterWidth);
  const timerWidths = snapshots.map((snapshot) => snapshot.timerWidth);
  expect(Math.max(...counterWidths) - Math.min(...counterWidths)).toBeLessThanOrEqual(1);
  expect(Math.max(...timerWidths) - Math.min(...timerWidths)).toBeLessThanOrEqual(1);
  for (const snapshot of snapshots) {
    expect(Math.abs(snapshot.counterWidth - snapshot.timerWidth)).toBeLessThanOrEqual(1);
  }
});

test("keeps the timer width fixed across elapsed formats", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  const formats = [
    { elapsedMs: -600_000, pattern: /^00:00$/ },
    { elapsedMs: 750_000, pattern: /^12:3\d$/ },
    { elapsedMs: 3_550_000, pattern: /^59:1\d$/ },
    { elapsedMs: 3_650_000, pattern: /^1:00:5\d$/ },
    { elapsedMs: 36_050_000, pattern: /^10:00:5\d$/ },
  ];
  const widths: number[] = [];
  for (const format of formats) {
    await page.evaluate((elapsedMs) => {
      localStorage.setItem(
        "slides:timer:demo",
        JSON.stringify({ startedAt: Date.now() - elapsedMs }),
      );
    }, format.elapsedMs);
    await page.reload();
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await expect(page.locator(".hud-timer")).toHaveText(format.pattern);
    const snapshot = await hudSnapshot(page);
    expect(snapshot.currentText).toBe("2");
    expect(snapshot.totalText).toBe("8");
    widths.push(snapshot.timerWidth);
  }

  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
});

test("keeps the HUD readable on dark, light, and white slides", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const cases = [
    { name: "dark /demo/2/", path: "/demo/2/", theme: "dark" },
    { name: "light /demo/2/", path: "/demo/2/", theme: "light" },
    { name: "white /long-demo/2/", path: "/long-demo/2/", theme: "dark" },
    { name: "white /long-demo/51/", path: "/long-demo/51/", theme: "dark" },
  ];

  for (const entry of cases) {
    await page.goto(entry.path);
    if (entry.theme === "light") {
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
    }
    const snapshot = await hudSnapshot(page);
    expect(parseColor(snapshot.colors.hudBackground)?.a, `${entry.name} backdrop`).toBe(0);

    expectContrast(
      `${entry.name} current`,
      hudContrast(snapshot, snapshot.colors.current, snapshot.colors.currentOpacity),
    );
    expectContrast(
      `${entry.name} total`,
      hudContrast(snapshot, snapshot.colors.total, snapshot.colors.totalOpacity),
    );
    expectContrast(
      `${entry.name} timer`,
      hudContrast(snapshot, snapshot.colors.timer, snapshot.colors.timerOpacity),
    );
  }

  await openPresenter(page, "/long-demo/");
  await expect(page.locator(".hud-current")).toHaveText("1");
  const darkSnapshot = await hudSnapshot(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".hud-current")).toHaveText("2");
  const whiteSnapshot = await hudSnapshot(page);

  expect(whiteSnapshot.colors.current).not.toBe(darkSnapshot.colors.current);
  expectContrast(
    "navigated white /long-demo/2/ current",
    hudContrast(whiteSnapshot, whiteSnapshot.colors.current, whiteSnapshot.colors.currentOpacity),
  );
  expectContrast(
    "navigated white /long-demo/2/ timer",
    hudContrast(whiteSnapshot, whiteSnapshot.colors.timer, whiteSnapshot.colors.timerOpacity),
  );
});

test("shares the slash-free page counter in the notes footer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/2/");

  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter-current]")).toHaveText("2");
  await expect(page.locator(".notes-footer [data-counter-total]")).toHaveText("8");
  await expect(page.locator(".notes-footer .page-counter-sr")).toHaveText([
    "ページ目、全",
    "ページ",
  ]);
  await expect(page.locator(".notes-footer [data-timer]")).toBeVisible();

  for (const theme of ["dark", "light"] as const) {
    if (theme === "light") {
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
    }
    const snapshot = await notesSnapshot(page);
    const background = parseColor(snapshot.background);
    expect(background).not.toBeNull();
    expectDiagonalDivider(snapshot.divider);

    for (const kind of ["current", "total", "timer"] as const) {
      const text = parseColor(snapshot.colors[kind]);
      expect(text, `${theme} notes ${kind}`).not.toBeNull();
      const ratio = rgbaContrastRatio(
        blend(text!, background!, text!.a * snapshot.opacities[kind]),
        background!,
      );
      expectContrast(`${theme} notes ${kind}`, ratio);
    }
  }
});

test("keeps the slide content clear of the HUD", async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 844, height: 390 },
  ]) {
    for (const path of ["/long-demo/2/", "/demo/1/"]) {
      await page.setViewportSize(viewport);
      await openPresenter(page, path);

      const metrics = await page.evaluate(() => {
        const body = document.querySelector<HTMLElement>(".slide.active .slide-body");
        const hud = document.querySelector<HTMLElement>(".hud");
        const progress = document.querySelector<HTMLElement>(".progress");
        if (body === null || hud === null || progress === null) {
          throw new Error("the slide chrome is missing");
        }
        return {
          bodyBottom: body.getBoundingClientRect().bottom,
          hudTop: hud.getBoundingClientRect().top,
          progressTop: progress.getBoundingClientRect().top,
        };
      });

      const label = `${path} ${viewport.width}x${viewport.height}`;
      expect(metrics.bodyBottom, label).toBeLessThanOrEqual(
        Math.min(metrics.hudTop, metrics.progressTop) + 1,
      );
    }
  }
});

test("fills the progress bar to the current page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/3/");

  const progress = page.locator(".progress");
  const ratio = () =>
    progress.evaluate((element) => element.getBoundingClientRect().width / window.innerWidth);

  expect(await ratio()).toBeCloseTo(3 / 8, 2);
  await page.keyboard.press("ArrowRight");
  await expect.poll(ratio).toBeCloseTo(4 / 8, 2);
  await expect(progress).toHaveCSS("transition-duration", "0.25s");
});

test("paints the progress bar with the dedicated copper token", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const scenarios = [
    { path: "/demo/2/", theme: "dark", token: "#b87333", slide: "#101014" },
    { path: "/long-demo/51/", theme: "dark", token: "#b87333", slide: "#ffffff" },
    { path: "/long-demo/9/", theme: "dark", token: "#b87333", slide: "#f0f0f0" },
    { path: "/long-demo/38/", theme: "dark", token: "#b87333", slide: "#eaeaea" },
    { path: "/demo/2/", theme: "light", token: "#a95724", slide: "#fafafa" },
    { path: "/long-demo/18/", theme: "light", token: "#a95724", slide: "#222222" },
  ] as const;

  for (const scenario of scenarios) {
    await test.step(`${scenario.theme} ${scenario.path}`, async () => {
      await page.goto(scenario.path);
      await expect(page.locator('html[data-client="ready"]')).toBeAttached();
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, scenario.theme);
      await expect(page.locator(".progress")).toHaveCSS(
        "background-color",
        hexToRgb(scenario.token),
      );

      const colors = await page.evaluate(() => {
        const progress = document.querySelector(".progress");
        const slide = document.querySelector(".slide.active");
        if (progress === null || slide === null) {
          throw new Error("the progress bar or active slide is missing");
        }
        const resolve = (name: string) => {
          const probe = document.createElement("div");
          probe.style.color = `var(${name})`;
          document.body.appendChild(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        };
        return {
          progress: getComputedStyle(progress).backgroundColor,
          token: resolve("--progress"),
          accent: resolve("--accent"),
          slide: getComputedStyle(slide).backgroundColor,
        };
      });

      expect(rgbToHex(colors.progress)).toBe(scenario.token);
      expect(colors.progress).toBe(colors.token);
      expect(colors.progress).not.toBe(colors.accent);
      expect(rgbToHex(colors.slide)).toBe(scenario.slide);
      expect(
        contrastRatio(rgbToHex(colors.progress), rgbToHex(colors.slide)),
      ).toBeGreaterThanOrEqual(3);

      const sentinel = await page.evaluate(() => {
        const root = document.documentElement;
        root.style.setProperty("--progress", "#123456");
        const progress = document.querySelector(".progress");
        if (progress === null) {
          throw new Error("the progress bar is missing");
        }
        const color = getComputedStyle(progress).backgroundColor;
        root.style.removeProperty("--progress");
        return color;
      });
      expect(sentinel).toBe("rgb(18, 52, 86)");
    });
  }
});

test("moves the progress bar with a transform instead of its width", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/3/");

  const progress = page.locator(".progress");
  const style = await progress.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      property: computed.transitionProperty,
      transform: computed.transform,
      ratio: element.getBoundingClientRect().width / window.innerWidth,
    };
  });

  expect(style.property).toBe("transform");
  expect(style.transform).not.toBe("none");
  expect(style.ratio).toBeCloseTo(3 / 8, 2);
});

test("fades the new slide in every time the page changes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  const animation = await page.locator(".slide.active").evaluate((element) => {
    const style = getComputedStyle(element);
    return { name: style.animationName, duration: style.animationDuration };
  });

  expect(animation.name).not.toBe("none");
  expect(animation.duration).toBe("0.5s");

  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() =>
      page.locator(".slide.active").evaluate((element) => getComputedStyle(element).animationName),
    )
    .not.toBe("none");
});

for (const viewport of viewports) {
  test(`fills ${viewport.width}x${viewport.height} with the stage`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/demo/2/");

    const metrics = await page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>(".stage");
      if (stage === null) {
        throw new Error("the stage is missing");
      }

      const rect = stage.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        left: rect.left,
        top: rect.top,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        noScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      };
    });

    expect(metrics.width).toBeCloseTo(metrics.viewport.width, 0);
    expect(metrics.height).toBeCloseTo(metrics.viewport.height, 0);
    expect(metrics.left).toBeCloseTo(0, 0);
    expect(metrics.top).toBeCloseTo(0, 0);
    expect(metrics.noScroll).toBe(true);
  });
}
