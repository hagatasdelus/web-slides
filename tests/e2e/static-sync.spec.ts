import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

test("hands the shared page to a tab opened later", async ({ context }) => {
  const first = await context.newPage();
  await first.goto(`${base}/demo/1/`);
  await first.keyboard.press("ArrowRight");
  await first.keyboard.press("ArrowRight");
  await expect(first.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");

  const second = await context.newPage();
  await second.goto(`${base}/demo/1/`);

  await expect(second.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  expect(await second.evaluate(() => localStorage.getItem("slides:state:demo"))).toContain(
    '"page":3',
  );
});

test("keeps the shared page across a reload", async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${base}/demo/1/`);
  await page.keyboard.press("ArrowRight");

  const second = await context.newPage();
  await second.goto(`${base}/demo/1/`);
  await expect(second.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "2");

  await second.goto(`${base}/demo/1/`);
  await second.reload();

  await expect(second.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "2");
});
