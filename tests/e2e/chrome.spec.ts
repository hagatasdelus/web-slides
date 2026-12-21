import { expect, test } from "./fixtures.ts";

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
  await expect(page.locator(".vertical-toggle")).toHaveCount(0);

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
  expect(style.ratio).toBeCloseTo(3 / 7, 2);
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
