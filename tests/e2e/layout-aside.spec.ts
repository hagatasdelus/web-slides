import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
];

const placementOf = (page: Page, pageNumber: number) =>
  page.evaluate((pageNumber) => {
    const body = document.querySelector(`.slide[data-page="${pageNumber}"] .slide-body`);
    const aside = body?.querySelector<HTMLElement>(".slide-aside");
    const text = body?.querySelector<HTMLElement>(".slide-main");
    if (
      body === null ||
      body === undefined ||
      aside === null ||
      aside === undefined ||
      text === null ||
      text === undefined
    ) {
      return undefined;
    }
    const bodyBox = body.getBoundingClientRect();
    const asideBox = aside.getBoundingClientRect();
    const textBox = text.getBoundingClientRect();
    const imageBox = aside.querySelector("img")?.getBoundingClientRect();
    return {
      bodyWidth: bodyBox.width,
      asideLeft: asideBox.left,
      asideRight: asideBox.right,
      asideTop: asideBox.top,
      asideBottom: asideBox.bottom,
      asideWidth: asideBox.width,
      textLeft: textBox.left,
      textTop: textBox.top,
      textRight: textBox.right,
      textBottom: textBox.bottom,
      textWidth: textBox.width,
      imageWidth: imageBox?.width ?? 0,
      imageHeight: imageBox?.height ?? 0,
      inside:
        asideBox.top >= bodyBox.top - 1 &&
        asideBox.bottom <= bodyBox.bottom + 1 &&
        asideBox.left >= bodyBox.left - 1 &&
        asideBox.right <= bodyBox.right + 1,
      overflow: body.scrollHeight - body.clientHeight,
    };
  }, pageNumber);

for (const viewport of viewports) {
  test(`keeps the right figure beside the text at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/demo/4/");

    const placement = await placementOf(page, 4);
    expect(placement).toBeDefined();
    expect(placement?.asideLeft).toBeGreaterThanOrEqual((placement?.textRight ?? 0) - 2);
    expect(placement?.inside).toBe(true);
    expect(placement?.overflow).toBeLessThanOrEqual(1);
  });

  test(`keeps the left figure beside the text at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/long-demo/13/");

    const placement = await placementOf(page, 13);
    expect(placement).toBeDefined();
    expect(placement?.asideRight).toBeLessThanOrEqual((placement?.textLeft ?? 0) + 2);
    expect(placement?.inside).toBe(true);
    expect(placement?.overflow).toBeLessThanOrEqual(1);
  });
}

test.describe("aside layouts on a phone held upright", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("stacks an inactive right figure below the text at full width", async ({ page }) => {
    await page.goto("/demo/");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator('.slide[data-page="4"]')).not.toHaveClass(/active/);

    const placement = await placementOf(page, 4);
    expect(placement).toBeDefined();
    expect(placement?.bodyWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.textWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.asideWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.imageWidth).toBeGreaterThan(0);
    expect(placement?.imageHeight).toBeGreaterThan(0);
    expect(placement?.inside).toBe(true);
    expect(placement?.textBottom).toBeLessThanOrEqual((placement?.asideTop ?? 0) + 2);
    expect(placement?.textLeft).toBeCloseTo(placement?.asideLeft ?? 0, 0);
  });

  test("stacks an inactive left figure above the text at full width", async ({ page }) => {
    await page.goto("/long-demo/");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator('.slide[data-page="13"]')).not.toHaveClass(/active/);

    const placement = await placementOf(page, 13);
    expect(placement).toBeDefined();
    expect(placement?.bodyWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.textWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.asideWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.imageWidth).toBeGreaterThan(0);
    expect(placement?.imageHeight).toBeGreaterThan(0);
    expect(placement?.inside).toBe(true);
    expect(placement?.asideBottom).toBeLessThanOrEqual((placement?.textTop ?? 0) + 2);
    expect(placement?.asideLeft).toBeCloseTo(placement?.textLeft ?? 0, 0);
  });

  test("stacks an active left figure above the text at full width", async ({ page }) => {
    await page.goto("/long-demo/13/");
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator('.slide[data-page="13"]')).toHaveClass(/active/);

    const placement = await placementOf(page, 13);
    expect(placement).toBeDefined();
    expect(placement?.bodyWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.textWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.asideWidth).toBeGreaterThanOrEqual(320);
    expect(placement?.imageWidth).toBeGreaterThan(0);
    expect(placement?.imageHeight).toBeGreaterThan(0);
    expect(placement?.inside).toBe(true);
    expect(placement?.asideBottom).toBeLessThanOrEqual((placement?.textTop ?? 0) + 2);
    expect(placement?.asideLeft).toBeCloseTo(placement?.textLeft ?? 0, 0);
  });
});
