import { expect, test } from "./fixtures.ts";

test("renders a full-width bold band above the stage", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  const band = page.locator(".telop");
  await expect(band).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("[data-telop-line]")).toHaveText(
    "MDX で書いたスライドがブラウザでそのまま発表できます",
  );

  const metrics = await band.evaluate((element) => {
    const style = getComputedStyle(element);
    const line = element.querySelector<HTMLElement>("[data-telop-line]");
    const lineStyle = line === null ? null : getComputedStyle(line);
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      width: rect.width,
      height: rect.height,
      fontSize: Number.parseFloat(style.fontSize),
      weight: style.fontWeight,
      background: style.backgroundColor,
      color: style.color,
      opacity: style.opacity,
      lineColor: lineStyle?.color ?? null,
      lineOpacity: lineStyle?.opacity ?? null,
    };
  });

  expect(metrics.top).toBe(0);
  expect(metrics.width).toBeCloseTo(1280, 0);
  expect(metrics.fontSize).toBeCloseTo(25.92, 1);
  expect(metrics.height).toBeCloseTo(metrics.fontSize * 2.1, 1);
  expect(metrics.weight).toBe("700");
  expect(metrics.background).toBe("rgba(250, 250, 250, 0.85)");
  expect(metrics.opacity).toBe("1");
  expect(metrics.color).toBe("rgba(17, 17, 17, 0.85)");
  expect(metrics.lineColor).toBe("rgba(17, 17, 17, 0.85)");
  expect(metrics.lineOpacity).toBe("1");
});

test("scrolls the script from right to left at the constant speed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  const line = page.locator("[data-telop-line]");
  await expect(line, "the script arrives after a fetch").not.toBeEmpty();
  const first = await line.evaluate((element) => ({
    left: element.getBoundingClientRect().left,
    at: performance.now(),
  }));
  await page.waitForTimeout(1000);
  const second = await line.evaluate((element) => ({
    left: element.getBoundingClientRect().left,
    at: performance.now(),
  }));

  const speed = ((first.left - second.left) / (second.at - first.at)) * 1000;
  expect(speed).toBeGreaterThan(140);
  expect(speed).toBeLessThan(220);
});

test("restarts the scroll on the next page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  const line = page.locator("[data-telop-line]");
  const left = () => line.evaluate((element) => element.getBoundingClientRect().left);

  await expect(line, "the script arrives after a fetch").not.toBeEmpty();
  await expect.poll(left, { timeout: 3000 }).toBeLessThan(1100);
  const before = await left();

  await page.keyboard.press("ArrowRight");
  await expect(line).toHaveText("レイアウトはマーカーひとつで切り替わります");
  await expect(line).toBeVisible();
  await expect.poll(left, { timeout: 2000 }).toBeGreaterThan(before + 20);
});

test("keeps a long script on one line instead of clipping it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");

  const line = await page.locator("[data-telop-line]").evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      whiteSpace: style.whiteSpace,
      height: element.getBoundingClientRect().height,
      fontSize: Number.parseFloat(style.fontSize),
    };
  });

  expect(line.whiteSpace).toBe("nowrap");
  expect(line.height).toBeLessThan(line.fontSize * 1.6);
});
