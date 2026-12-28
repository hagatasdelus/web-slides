import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures.ts";
import { activePage, openPresenter } from "./helpers.ts";
import { speechLog, stubSpeech } from "./tts-fakes.ts";

const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

const action = (page: Page, name: "telop" | "speech" | "light-table" | "help") =>
  page.locator(`.mobile-actions [data-action="${name}"]`);

test("keeps the action bar hidden on desktop windows, including narrow ones", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/2/");

  await expect(page.locator(".mobile-actions")).toHaveCount(1);
  await expect(page.locator(".mobile-actions")).toBeHidden();
  for (const name of ["telop", "speech", "light-table", "help"] as const) {
    await expect(action(page, name)).toHaveCount(1);
    await expect(action(page, name)).toBeHidden();
  }

  await page.setViewportSize(portrait);
  await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
  await expect(page.locator(".mobile-actions")).toBeHidden();
});

test.describe("on a phone in portrait", () => {
  test.use({ viewport: portrait, hasTouch: true, isMobile: true });

  test("keeps the action bar visible in vertical mode and toggles the telop", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "true");
    await expect(page.locator(".mobile-actions")).toBeVisible();
    await expect(action(page, "telop")).toBeVisible();
    await expect(action(page, "speech")).toBeVisible();
    await expect(action(page, "light-table")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");

    await page.locator(".vertical-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".telop")).toBeVisible();

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeHidden();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });
});

test.describe("on a phone in landscape", () => {
  test.use({ viewport: landscape, hasTouch: true, isMobile: true });

  test("toggles the telop from the action bar like t", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-vertical", "false");
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");

    await action(page, "telop").click();
    await expect(page.locator(".telop")).toBeHidden();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await page.keyboard.press("t");
    await expect(page.locator(".telop")).toBeVisible();
    await expect(action(page, "telop")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });

  test("starts and stops the reading from the action bar like v", async ({ page }) => {
    await stubSpeech(page);
    await openPresenter(page, "/demo/2/");

    await action(page, "speech").click();
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".deck")).toHaveAttribute("data-speaking", "true");
    await expect
      .poll(async () =>
        (await speechLog(page)).spoken.some((line) =>
          line.includes("ブラウザでそのまま発表できます"),
        ),
      )
      .toBe(true);
    expect(await activePage(page)).toBe(2);

    await action(page, "speech").click();
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".deck")).not.toHaveAttribute("data-speaking", "true");
    expect(await activePage(page)).toBe(2);

    await page.keyboard.press("v");
    await expect(action(page, "speech")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);
  });

  test("opens and closes the light table from the action bar like o", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await action(page, "light-table").click();
    await expect(page.locator(".light-table")).toBeVisible();
    await expect(action(page, "light-table")).toHaveAttribute("aria-pressed", "true");
    expect(await activePage(page)).toBe(2);

    await action(page, "light-table").click();
    await expect(page.locator(".light-table")).toHaveCount(0);
    await expect(action(page, "light-table")).toHaveAttribute("aria-pressed", "false");
    expect(await activePage(page)).toBe(2);

    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toBeVisible();
    await expect(action(page, "light-table")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("o");
    await expect(page.locator(".light-table")).toHaveCount(0);
  });

  test("opens the help dialog from the action bar", async ({ page }) => {
    await openPresenter(page, "/demo/2/");

    await action(page, "help").click();
    await expect(page.locator("dialog.help")).toBeVisible();
    expect(await activePage(page)).toBe(2);

    await page.locator("dialog.help").getByRole("button", { name: "閉じる" }).click();
    await expect(page.locator("dialog.help")).toBeHidden();
    expect(await activePage(page)).toBe(2);
  });

  test("omits the telop button on a deck without the telop flag", async ({ page }) => {
    await page.route("**/demo/**", async (route) => {
      if (route.request().resourceType() !== "document") {
        return route.fallback();
      }

      const response = await route.fetch();
      const body = (await response.text()).replace('data-telop="true"', 'data-telop="false"');
      await route.fulfill({ response, body });
    });
    await openPresenter(page, "/demo/2/");

    await expect(page.locator("html")).toHaveAttribute("data-telop", "false");
    await expect(action(page, "telop")).toHaveCount(0);
    await expect(action(page, "speech")).toBeVisible();
    await expect(action(page, "light-table")).toBeVisible();
  });
});
