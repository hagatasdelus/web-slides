import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

const ring = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (element === null) {
      return undefined;
    }

    const style = getComputedStyle(element);
    return {
      tag: element.tagName,
      className: element.className,
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      opacity: style.opacity,
      inDeck: element.closest(".deck") !== null,
      focusVisible: element.matches(":focus-visible"),
    };
  });

const tabTo = async (page: Page, className: string) => {
  for (let press = 0; press < 8; press += 1) {
    await page.keyboard.press("Tab");
    const reached = await page.evaluate(
      (name) => document.activeElement?.classList.contains(name) ?? false,
      className,
    );
    if (reached) {
      return;
    }
  }

  throw new Error(`.${className} is not reachable with Tab`);
};

test("the copy button is reachable with Tab and shows a focus ring", async ({ page }) => {
  await page.goto("/demo/6/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  await tabTo(page, "code-copy");

  await expect.poll(async () => (await ring(page))?.opacity).toBe("1");
  const focused = await ring(page);
  expect(focused?.focusVisible).toBe(true);
  expect(focused?.inDeck).toBe(true);
  expect(focused?.outlineStyle).not.toBe("none");
  expect(focused?.outlineWidth).toBeGreaterThanOrEqual(1);
});

test("the help close and the light table cells show a focus ring", async ({ page }) => {
  await page.goto("/demo/1/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("?");
  await page.keyboard.press("Tab");
  const close = await ring(page);
  expect(close?.className).toContain("help-close");
  expect(close?.focusVisible).toBe(true);
  expect(close?.outlineStyle).not.toBe("none");
  expect(close?.outlineWidth).toBeGreaterThanOrEqual(1);

  await page.keyboard.press("Escape");
  await page.keyboard.press("o");
  await page.keyboard.press("Tab");
  const cell = await ring(page);
  expect(cell?.className).toContain("light-table-cell");
  expect(cell?.outlineStyle).toBe("solid");
  expect(cell?.outlineWidth).toBeGreaterThanOrEqual(2);
});
