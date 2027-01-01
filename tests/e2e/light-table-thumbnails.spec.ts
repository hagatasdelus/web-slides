import { expect, test } from "./fixtures.ts";

type ThumbnailMetrics = {
  slideTextAlign: string;
  bodyTextAlign: string;
  headingTextAlign: string;
  paddingTopRatio: number;
  paddingLeftRatio: number;
  paddingBottomRatio: number;
  bodyFontRatio: number;
  headingFontRatio: number;
};

const metricsOf = (page: import("@playwright/test").Page, selector: string) =>
  page.evaluate((selector): ThumbnailMetrics => {
    const slide = document.querySelector<HTMLElement>(selector);
    if (slide === null) {
      throw new Error(`missing slide: ${selector}`);
    }
    const body = slide.querySelector<HTMLElement>(".slide-body");
    const heading = slide.querySelector<HTMLElement>("h1, h2");
    if (body === null || heading === null) {
      throw new Error(`missing slide content: ${selector}`);
    }
    const rect = slide.getBoundingClientRect();
    const slideStyle = getComputedStyle(slide);
    const bodyStyle = getComputedStyle(body);
    const headingStyle = getComputedStyle(heading);
    const round = (value: number) => Number(value.toFixed(4));
    return {
      slideTextAlign: slideStyle.textAlign,
      bodyTextAlign: bodyStyle.textAlign,
      headingTextAlign: headingStyle.textAlign,
      paddingTopRatio: round(parseFloat(slideStyle.paddingTop) / rect.height),
      paddingLeftRatio: round(parseFloat(slideStyle.paddingLeft) / rect.width),
      paddingBottomRatio: round(parseFloat(slideStyle.paddingBottom) / rect.height),
      bodyFontRatio: round(parseFloat(bodyStyle.fontSize) / rect.width),
      headingFontRatio: round(parseFloat(headingStyle.fontSize) / rect.width),
    };
  }, selector);

const openLightTable = async (page: import("@playwright/test").Page, path: string) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(path);
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();
};

const readNotesPreview = async (page: import("@playwright/test").Page, path: string) => {
  await page.goto(path);
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  return metricsOf(page, ".notes-group:not([hidden]) .notes-preview .slide");
};

for (const pageNumber of [1, 2]) {
  test(`scales page ${pageNumber} like the notes preview without inheriting button centering`, async ({
    page,
  }) => {
    await openLightTable(page, `/demo/${pageNumber}/`);
    const light = await metricsOf(page, `.light-table-cell[data-page="${pageNumber}"] .slide`);
    await page.keyboard.press("Escape");

    const notes = await readNotesPreview(page, `/demo/notes/${pageNumber}/`);

    expect(light.slideTextAlign).toBe("start");
    expect(light.bodyTextAlign).toBe("start");
    expect(light.headingTextAlign).toBe("start");
    expect(light.paddingTopRatio).toBeCloseTo(notes.paddingTopRatio, 4);
    expect(light.paddingLeftRatio).toBeCloseTo(notes.paddingLeftRatio, 4);
    expect(light.paddingBottomRatio).toBeCloseTo(notes.paddingBottomRatio, 4);
    expect(light.bodyFontRatio).toBeCloseTo(notes.bodyFontRatio, 3);
    expect(light.headingFontRatio).toBeCloseTo(notes.headingFontRatio, 3);
  });
}

test("keeps the centered slide body centered inside the light table", async ({ page }) => {
  await openLightTable(page, "/demo/3/");

  const centered = await metricsOf(page, '.light-table-cell[data-page="3"] .slide');
  const left = await metricsOf(page, '.light-table-cell[data-page="2"] .slide');

  expect(centered.slideTextAlign).toBe("start");
  expect(centered.bodyTextAlign).toBe("center");
  expect(centered.headingTextAlign).toBe("center");
  expect(left.bodyTextAlign).toBe("start");
  expect(left.headingTextAlign).toBe("start");
});

const fontRatiosOf = (page: import("@playwright/test").Page, selector: string) =>
  page.evaluate((selector) => {
    const slide = document.querySelector<HTMLElement>(selector);
    if (slide === null) {
      throw new Error(`missing slide: ${selector}`);
    }
    const width = slide.getBoundingClientRect().width;
    const ratios: Record<string, number> = {};
    const targets: [string, string][] = [
      ["body", ".slide-body"],
      ["heading", ".slide-body h1, .slide-body h2"],
      ["titleHeading", ".title-heading"],
      ["description", ".title-description"],
      ["author", ".title-author"],
      ["meta", ".title-meta"],
    ];
    for (const [name, childSelector] of targets) {
      const child = slide.querySelector<HTMLElement>(childSelector);
      if (child === null) {
        continue;
      }
      ratios[name] = Number((parseFloat(getComputedStyle(child).fontSize) / width).toFixed(4));
    }
    return ratios;
  }, selector);

test("keeps every text ratio proportional to the slide at 1920x1080", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const pageNumber of [1, 2]) {
    await page.goto(`/demo/${pageNumber}/`);
    await expect(page.locator('[data-client="ready"]')).toBeAttached();
    const actual = await fontRatiosOf(page, ".slide.active");

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    const light = await fontRatiosOf(page, `.light-table-cell[data-page="${pageNumber}"] .slide`);
    await page.keyboard.press("Escape");

    expect(Object.keys(light).sort()).toEqual(Object.keys(actual).sort());
    for (const [name, ratio] of Object.entries(actual)) {
      expect(Math.abs((light[name] ?? 0) - ratio), `page ${pageNumber}: ${name}`).toBeLessThan(
        0.001,
      );
    }
  }
});

test("reserves the telop band above wide image-only thumbnails", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/notes/8/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  const ratio = await page
    .locator(".notes-group:not([hidden]) .notes-preview:not(.notes-preview-next) .slide")
    .evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return Number.parseFloat(getComputedStyle(element).paddingTop) / rect.height;
    });
  expect(ratio).toBeCloseTo(0.0756, 3);
});

test("does not carry the audience fit scale into light table thumbnails", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/long-demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  await expect
    .poll(() =>
      page
        .locator(".slide.active")
        .evaluate((element) => (element as HTMLElement).style.getPropertyValue("--slide-fit")),
    )
    .not.toBe("");
  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();
  const zoom = await page
    .locator('.light-table-cell[data-page="2"] .slide-body')
    .evaluate((element) => getComputedStyle(element).zoom);
  expect(zoom).toBe("1");
});

test.describe("on a phone in portrait", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("keeps light table and notes thumbnails inside their frames in portrait", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/demo/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    await expect(page.locator(".light-table-cell")).toHaveCount(8);
    const images = page.locator(".light-table-cell img");
    expect(await images.count()).toBeGreaterThan(0);
    await images.evaluateAll(async (elements) => {
      await Promise.all(
        elements.map(async (element) => {
          if (!(element instanceof HTMLImageElement)) {
            return;
          }
          if (!element.complete) {
            await new Promise<void>((resolve) => {
              element.addEventListener("load", () => resolve(), { once: true });
              element.addEventListener("error", () => resolve(), { once: true });
            });
          }
          await element.decode().catch(() => undefined);
        }),
      );
    });

    const clipped = await page.locator(".light-table-cell").evaluateAll((cells) =>
      cells.flatMap((cell) => {
        const frame = cell.querySelector(".light-table-frame")!.getBoundingClientRect();
        const elements = cell.querySelectorAll(".slide, .slide img, .slide figure");
        return [...elements].flatMap((element) => {
          const rect = element.getBoundingClientRect();
          const overflows =
            rect.top < frame.top - 1 ||
            rect.bottom > frame.bottom + 1 ||
            rect.left < frame.left - 1 ||
            rect.right > frame.right + 1;
          return overflows
            ? [
                {
                  page: cell.getAttribute("data-page"),
                  element: element.tagName,
                  bottom: Math.round(rect.bottom - frame.bottom),
                },
              ]
            : [];
        });
      }),
    );
    expect(clipped).toEqual([]);
    await page.keyboard.press("Escape");

    await page.goto("/demo/notes/2/");
    await expect(page.locator('[data-client="ready"]')).toBeAttached();
    const preview = await page
      .locator(".notes-group:not([hidden]) .notes-preview")
      .first()
      .boundingBox();
    const notesSlide = await page
      .locator(".notes-group:not([hidden]) .notes-preview .slide")
      .first()
      .boundingBox();
    expect(preview).not.toBeNull();
    expect(notesSlide).not.toBeNull();
    expect(notesSlide!.y).toBeGreaterThanOrEqual(preview!.y - 1);
    expect(notesSlide!.y + notesSlide!.height).toBeLessThanOrEqual(
      preview!.y + preview!.height + 1,
    );
  });
});
