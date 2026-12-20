import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

const linkCells = (page: import("@playwright/test").Page) =>
  page.locator(".light-table-cell", { has: page.locator(".light-table-frame a") });

test("a click on a link inside a thumbnail jumps instead of following the link", async ({
  page,
}) => {
  await page.goto("/demo/1/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("o");

  const cells = linkCells(page);
  const pages = await cells.evaluateAll((found) => found.map((cell) => Number(cell.dataset.page)));
  const index = pages.findIndex((number) => number !== 1);
  if (index === -1) {
    throw new Error(`no thumbnail with a link on another page: ${pages.join(", ")}`);
  }

  const cell = cells.nth(index);
  const target = pages[index] ?? 0;
  expect(target).not.toBe(1);
  const box = await cell.locator(".light-table-frame a").first().boundingBox();
  if (box === null) {
    throw new Error("the link was not laid out");
  }

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect.poll(() => activePage(page)).toBe(target);
  expect(new URL(page.url()).pathname).toBe(`/demo/${target}/`);
  await expect(page.locator(".light-table")).toHaveCount(0);
});

test("the keyboard stays on the cells, not on what they show", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("o");

  for (let press = 0; press < 4; press += 1) {
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveClass(/light-table-cell/);
  }
});

test("the link on the slide itself still follows its href", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.locator(".slide.active a").first().click();

  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
});
