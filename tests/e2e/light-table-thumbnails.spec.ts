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
