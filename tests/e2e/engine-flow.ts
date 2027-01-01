import { expect, test } from "./fixtures.ts";

import { audience } from "./helpers.ts";

export function defineCoreFlow(): void {
  test("presents, opens the help and walks the deck", async ({ page, browser }) => {
    await page.goto("/demo/2/");
    await expect(audience(page)).toHaveAttribute("data-page", "2");

    await page.keyboard.press("ArrowRight");
    await expect(audience(page)).toHaveAttribute("data-page", "3");

    await page.keyboard.press("?");
    await expect(page.locator("[data-help]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-help]")).toBeHidden();

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".light-table")).toBeHidden();

    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".vertical-toggle")).toBeHidden();

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    try {
      const phone = await mobile.newPage();
      await phone.goto("/demo/2/");
      await expect(phone.locator("html")).toHaveAttribute("data-vertical", "true");
    } finally {
      await mobile.close();
    }
  });

  test("opens the notes screen", async ({ page }) => {
    await page.goto("/demo/notes/2/");
    await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
    await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText(
      "2",
    );
    await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText(
      "3",
    );
    await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");
  });
}
