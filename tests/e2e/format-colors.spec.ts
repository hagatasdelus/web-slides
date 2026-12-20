import { expect, test } from "./fixtures.ts";

const style = (page: import("@playwright/test").Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

const rgb = (value: string) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (hex === undefined) {
    return value.trim();
  }

  const channel = (offset: number) => Number.parseInt(hex.slice(offset, offset + 2), 16);
  return `rgb(${channel(0)}, ${channel(2)}, ${channel(4)})`;
};

test("paints bold text with the strong colour", async ({ page }) => {
  await page.goto("/demo/2/");

  const strong = page.locator(".slide.active strong").first();
  await expect(strong).toBeVisible();

  expect(await style(page, ".slide.active strong", "color")).toBe(
    rgb(await style(page, ".deck", "--strong")),
  );
});

test("draws the annotation smaller than the body text", async ({ page }) => {
  await page.goto("/demo/2/");

  const note = page.locator(".slide.active .note").first();
  await expect(note).toBeVisible();

  const noteSize = Number.parseFloat(await style(page, ".slide.active .note", "font-size"));
  const bodySize = Number.parseFloat(await style(page, ".slide.active .slide-body", "font-size"));

  expect(noteSize).toBeLessThan(bodySize);
});

test("fades the arrow instead of painting it like the text", async ({ page }) => {
  await page.goto("/demo/2/");

  const arrow = page.locator(".slide.active .arrow").first();
  await expect(arrow).toBeVisible();

  expect(await style(page, ".slide.active .arrow", "color")).not.toBe(
    await style(page, ".slide.active .slide-body", "color"),
  );
});

test("scales the body text with the size marker", async ({ page }) => {
  await page.goto("/demo/2/");

  const size = async () =>
    Number.parseFloat(await style(page, ".slide.active .slide-body", "font-size"));
  const before = await size();

  await page.locator(".slide.active").evaluate((element) => {
    (element as HTMLElement).style.setProperty("--slide-size", "1.5");
  });

  expect(await size()).toBeGreaterThan(before * 1.4);
});
