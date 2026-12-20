import { expect, type Page } from "@playwright/test";

export const audience = (page: Page) => page.locator('.deck[data-mode="audience"]');

export const activePage = async (page: Page): Promise<number> => {
  const value = await audience(page).getAttribute("data-page");
  const found = Number(value);

  if (value === null || !Number.isInteger(found) || found < 1) {
    throw new Error(`the deck has no page: ${String(value)}`);
  }

  return found;
};

export const waitForFrame = (page: Page) => page.evaluate(() => new Promise(requestAnimationFrame));

// Keys and pointer moves only reach the page once the client has taken over from the server HTML.
export const openPresenter = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
};
