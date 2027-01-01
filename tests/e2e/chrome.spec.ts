import { contrastRatio } from "../../app/lib/contrast.ts";
import { expect, test } from "./fixtures.ts";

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

test("keeps the chrome to the counter, the timer and the progress bar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  await expect(page.locator(".hud-counter")).toHaveText("2 / 8");
  await expect(page.locator(".hud-timer")).toBeVisible();
  await expect(page.locator(".hud").locator("a, button")).toHaveCount(0);
  await expect(page.locator("nav.controls")).toHaveCount(0);
  await expect(page.locator(".vertical-toggle")).toBeHidden();

  const metrics = await page.locator(".hud").evaluate((hud) => {
    const [first, second] = [...hud.children].map((child) => child.getBoundingClientRect());
    const style = getComputedStyle(hud.querySelector(".hud-counter")!);
    return {
      gap: second!.top - first!.bottom,
      lineHeight: style.lineHeight,
      fontSize: style.fontSize,
    };
  });

  expect(metrics.gap).toBeCloseTo(0, 0);
  expect(metrics.lineHeight).toBe(metrics.fontSize);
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
