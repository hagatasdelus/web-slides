import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

const mockTelop = async (page: Page, deck: string, pageNumber: number) => {
  await page.route(`**/telop/${deck}.json`, (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ [String(pageNumber)]: "内容とテロップの重なりを確認するテロップ" }),
    }),
  );
};

const waitForSettledSlide = async (page: Page) => {
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
  await expect(page.locator(".telop")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    await Promise.all((slide?.getAnimations() ?? []).map((animation) => animation.finished));
  });
};

const measureAgainstChrome = (page: Page) =>
  page.evaluate(() => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    const body = slide?.querySelector<HTMLElement>(".slide-body");
    const telop = document.querySelector<HTMLElement>(".telop");
    const hud = document.querySelector<HTMLElement>(".hud");
    const progress = document.querySelector<HTMLElement>(".progress");
    if (
      slide === null ||
      body === null ||
      body === undefined ||
      telop === null ||
      hud === null ||
      progress === null
    ) {
      throw new Error("the active slide or presentation chrome is missing");
    }
    const children = [...body.children].map((child) => child.getBoundingClientRect());
    if (children.length === 0) {
      throw new Error("the active slide has no content");
    }
    return {
      telopBottom: telop.getBoundingClientRect().bottom,
      contentTop: Math.min(...children.map((rect) => rect.top)),
      bodyScrollHeight: body.scrollHeight,
      bodyClientHeight: body.clientHeight,
      bodyBottom: body.getBoundingClientRect().bottom,
      hudTop: hud.getBoundingClientRect().top,
      progressTop: progress.getBoundingClientRect().top,
    };
  });

const expectContentClearOfChrome = async (page: Page, label: string) => {
  const metrics = await measureAgainstChrome(page);
  expect(metrics.contentTop, `${label} content starts below the telop`).toBeGreaterThanOrEqual(
    metrics.telopBottom - 1,
  );
  expect(metrics.bodyScrollHeight, `${label} body is not clipped`).toBeLessThanOrEqual(
    metrics.bodyClientHeight + 1,
  );
  expect(metrics.bodyBottom, `${label} body ends above the bottom chrome`).toBeLessThanOrEqual(
    Math.min(metrics.hudTop, metrics.progressTop) + 1,
  );
};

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

test.describe("on a phone held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test("keeps dense slide content clear of the telop and bottom chrome", async ({ page }) => {
    await mockTelop(page, "demo", 6);
    await page.goto("/demo/6/");
    await waitForSettledSlide(page);
    await expectContentClearOfChrome(page, "demo page 6");

    await mockTelop(page, "long-demo", 2);
    await page.goto("/long-demo/2/");
    await waitForSettledSlide(page);
    await expectContentClearOfChrome(page, "long-demo page 2");
  });
});

test.describe("on a phone held upright in horizontal mode", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("keeps dense slide content clear of the telop and bottom chrome", async ({ page }) => {
    await mockTelop(page, "demo", 6);
    await page.goto("/demo/6/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.locator(".vertical-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await waitForSettledSlide(page);
    await expectContentClearOfChrome(page, "demo page 6");

    await mockTelop(page, "long-demo", 2);
    await page.goto("/long-demo/2/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.locator(".vertical-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await waitForSettledSlide(page);
    await expectContentClearOfChrome(page, "long-demo page 2");
  });
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
]) {
  test(`keeps dense slide content clear of the telop and bottom chrome at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await mockTelop(page, "long-demo", 2);
    await page.goto("/long-demo/2/");
    await waitForSettledSlide(page);
    await expectContentClearOfChrome(
      page,
      `long-demo page 2 at ${viewport.width}x${viewport.height}`,
    );
  });
}

test("refits when content grows after the slide has been fitted", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 260 });
  await mockTelop(page, "demo", 1);
  await page.goto("/demo/1/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  await expect.poll(fit).toBeLessThan(1);
  const before = await fit();

  await slide.locator(".title-heading").evaluate((element) => {
    element.textContent = (element.textContent ?? "").repeat(4);
  });
  await expect.poll(fit).toBeLessThan(before);

  const overflow = await slide
    .locator(".slide-body")
    .evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(overflow).toBeLessThanOrEqual(1);
});
test("refits when temporary content is removed", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await mockTelop(page, "demo", 2);
  await page.goto("/demo/2/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  expect(await fit()).toBe(1);

  await slide.locator(".slide-body").evaluate((body) => {
    body.insertAdjacentHTML(
      "beforeend",
      `<div data-test="extra">${"<p>追加の長い内容</p>".repeat(12)}</div>`,
    );
  });
  await expect.poll(fit).toBeLessThan(1);

  await slide.locator('[data-test="extra"]').evaluate((element) => element.remove());
  await expect.poll(fit).toBe(1);
});

test("restores the title fit after the viewport grows", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 220 });
  await mockTelop(page, "demo", 1);
  await page.goto("/demo/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  await expect.poll(fit).toBeLessThan(1);

  await page.setViewportSize({ width: 844, height: 500 });
  await expect.poll(fit).toBe(1);
});

test("restores the fit when the viewport shrinks and grows within a frame", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await mockTelop(page, "demo", 2);
  await page.goto("/demo/2/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  expect(await fit()).toBe(1);

  await page.setViewportSize({ width: 844, height: 185 });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect.poll(fit).toBeLessThan(1);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(fit).toBe(1);
});

test("refits when content shrinks while the fit is settling", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await mockTelop(page, "demo", 2);
  await page.goto("/demo/2/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  await page.setViewportSize({ width: 844, height: 220 });
  await expect.poll(fit).toBeLessThan(1);
  const settled = await fit();

  await page.evaluate(() => {
    const list = document.querySelector<HTMLElement>(".slide.active .slide-body ul");
    if (list === null) {
      throw new Error("the active slide list is missing");
    }
    list.insertAdjacentHTML("beforeend", '<li data-test="extra">追加の短い内容</li>');
    const original = CSSStyleDeclaration.prototype.setProperty;
    let applies = 0;
    CSSStyleDeclaration.prototype.setProperty = function (property, value, priority) {
      const result = original.call(this, property, value, priority);
      if (property === "--slide-fit" && Number(value) < 1) {
        applies += 1;
        if (applies === 2) {
          document.querySelector('[data-test="extra"]')?.remove();
        }
      }
      return result;
    };
  });
  await expect.poll(fit).toBeCloseTo(settled, 3);
  await expect(page.locator('[data-test="extra"]')).toHaveCount(0);
});

test("keeps a fitted slide stable when an image does not scale with zoom", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await mockTelop(page, "demo", 2);
  await page.goto("/demo/2/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  await slide.locator(".slide-body").evaluate(async (body) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2000;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    context?.fillRect(0, 0, canvas.width, canvas.height);
    body.innerHTML = `<img src="${canvas.toDataURL()}" alt=""><p>${"これは折り返しの境界を確認するための長い文章です。".repeat(12)}</p>`;
    const image = body.querySelector<HTMLImageElement>("img");
    if (image === null) {
      throw new Error("the test image is missing");
    }
    await image.decode();
  });

  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  await expect.poll(fit).toBeLessThan(1);
  await page.waitForTimeout(100);
  const samples = await page.evaluate(async () => {
    const element = document.querySelector<HTMLElement>(".slide.active");
    const values: number[] = [];
    for (let index = 0; index < 8; index += 1) {
      await new Promise(requestAnimationFrame);
      values.push(Number(element?.style.getPropertyValue("--slide-fit") || "1"));
    }
    return values;
  });
  expect(new Set(samples).size).toBe(1);
  expect(samples[0]).toBeLessThan(1);
});

test("reserves the telop band before the script arrives", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const { promise: gate, resolve } = Promise.withResolvers<void>();
  await page.route("**/telop/demo.json", async (route) => {
    await gate;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ "2": "内容とテロップの重なりを確認するテロップ" }),
    });
  });
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  const paddingTop = () =>
    page.locator(".slide.active").evaluate((element) => getComputedStyle(element).paddingTop);
  const before = await paddingTop();

  resolve();
  await expect(page.locator(".telop")).toBeVisible();
  const after = await paddingTop();
  const telopHeight = await page
    .locator(".telop")
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(after).toBe(before);
  expect(Number.parseFloat(before)).toBeGreaterThanOrEqual(telopHeight - 1);
});

test("keeps notes previews aligned with audience padding on pages without telop text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const fetched = page.waitForResponse("**/telop/demo.json");
  await page.goto("/demo/1/");
  await fetched;
  await expect(page.locator(".telop")).toBeHidden();
  const audience = await page.locator(".slide.active").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return Number.parseFloat(getComputedStyle(element).paddingTop) / rect.height;
  });

  await page.goto("/demo/notes/1/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  const preview = await page
    .locator(".notes-group:not([hidden]) .notes-preview .slide")
    .first()
    .evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return Number.parseFloat(getComputedStyle(element).paddingTop) / rect.height;
    });
  expect(preview).toBeCloseTo(audience, 3);
});

test("keeps notes preview telop padding matched at the clamp limits", async ({ page }) => {
  for (const viewport of [
    { width: 844, height: 390 },
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/demo/2/");
    await waitForSettledSlide(page);
    const audience = await page.locator(".slide.active").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return Number.parseFloat(getComputedStyle(element).paddingTop) / rect.height;
    });

    await page.goto("/demo/notes/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();
    const preview = await page
      .locator(".notes-group:not([hidden]) .notes-preview:not(.notes-preview-next) .slide")
      .first()
      .evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return Number.parseFloat(getComputedStyle(element).paddingTop) / rect.height;
      });
    expect(preview, `${viewport.width}x${viewport.height}`).toBeCloseTo(audience, 3);
  }
});

test("keeps a fitted slide stable when zoom changes wrapping", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 185 });
  await mockTelop(page, "demo", 2);
  await page.goto("/demo/2/");
  await waitForSettledSlide(page);

  const slide = page.locator(".slide.active");
  await slide.locator(".slide-body").evaluate((body) => {
    body.innerHTML = `<p>${"あ".repeat(130)}</p>`;
  });
  await page.setViewportSize({ width: 844, height: 186 });
  await page.waitForTimeout(30);
  await page.setViewportSize({ width: 844, height: 185 });

  const fit = () =>
    slide.evaluate((element) =>
      Number((element as HTMLElement).style.getPropertyValue("--slide-fit") || "1"),
    );
  await expect.poll(fit).toBeLessThan(1);
  await page.waitForTimeout(100);
  const samples = await page.evaluate(async () => {
    const element = document.querySelector<HTMLElement>(".slide.active");
    const values: number[] = [];
    for (let index = 0; index < 8; index += 1) {
      await new Promise(requestAnimationFrame);
      values.push(Number(element?.style.getPropertyValue("--slide-fit") || "1"));
    }
    return values;
  });
  expect(new Set(samples).size).toBe(1);
  expect(samples[0]).toBeLessThan(1);

  await page.setViewportSize({ width: 844, height: 400 });
  await expect.poll(fit).toBe(1);
});
