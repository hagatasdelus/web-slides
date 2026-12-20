import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

test("ticks the telop from the exported asset", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/demo/2/`);

  const band = page.locator(".telop");
  await expect(page.locator("[data-telop-line]")).toHaveText(
    "MDX で書いたスライドがブラウザでそのまま発表できます",
  );
  await expect(band).toBeVisible();

  const line = page.locator("[data-telop-line]");
  const left = async () => (await line.boundingBox())?.x ?? Number.POSITIVE_INFINITY;
  const start = await left();
  await page.waitForTimeout(500);
  const moved = await left();

  expect(moved).toBeLessThan(start - 40);

  await page.keyboard.press("t");
  await expect(band).toBeHidden();

  await page.keyboard.press("t");
  await expect(band).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-telop-line]")).toHaveText(
    "レイアウトはマーカーひとつで切り替わります",
  );
  expect(errors).toEqual([]);
});
