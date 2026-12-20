import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";

const withoutFlag = (page: Page) =>
  page.route("**/demo/**", async (route) => {
    if (route.request().resourceType() !== "document") {
      return route.fallback();
    }

    const response = await route.fetch();
    const body = (await response.text()).replace('data-telop="true"', 'data-telop="false"');
    await route.fulfill({ response, body });
  });

test("keeps the telop hidden on a deck without the telop flag", async ({ page }) => {
  await withoutFlag(page);
  await openPresenter(page, "/demo/2/");
  await expect(page.locator("html")).toHaveAttribute("data-telop", "false");

  const band = page.locator(".telop");
  await expect(band).toBeHidden();

  await page.keyboard.press("t");
  await expect(band).toBeHidden();

  await page.evaluate(() => {
    const channel = new BroadcastChannel("slides-intent");
    channel.postMessage({ deck: "demo", intent: "telop" });
    channel.close();
  });
  await page.waitForTimeout(300);
  await expect(band).toBeHidden();

  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  await expect(band).toBeHidden();
});
