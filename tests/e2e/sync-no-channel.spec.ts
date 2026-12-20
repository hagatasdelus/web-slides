import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";
import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

const hideBroadcastChannel = (context: import("@playwright/test").BrowserContext) =>
  context.addInitScript(() => {
    Object.defineProperty(window, "BroadcastChannel", { configurable: true, value: undefined });
  });

test("follows the poll when the browser has no BroadcastChannel", async ({ context, request }) => {
  await hideBroadcastChannel(context);
  const page = await context.newPage();
  const posts: string[] = [];
  page.on("request", (outgoing) => {
    if (outgoing.method() === "POST" && outgoing.url().includes("__current-slide")) {
      posts.push(outgoing.url());
    }
  });

  await page.goto("/demo/1/");
  await expect.poll(() => activePage(page)).toBe(1);
  expect(
    await page.evaluate(
      () => typeof (window as unknown as { BroadcastChannel?: unknown }).BroadcastChannel,
    ),
  ).toBe("undefined");

  expect(
    (await request.post("/__current-slide", { data: { deck: "demo", page: 4 } })).status(),
  ).toBe(204);
  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(4);

  posts.length = 0;
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => activePage(page)).toBe(5);
  await expect.poll(() => posts.length, { timeout: 3000 }).toBe(1);
});

test("follows storage when the browser has no BroadcastChannel", async ({ context }) => {
  await hideBroadcastChannel(context);
  const first = await context.newPage();
  await first.goto(`${base}/demo/1/`);
  await expect(first.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "1");

  const second = await context.newPage();
  await second.goto(`${base}/demo/3/`);
  await expect(second.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");

  await expect(first.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3", {
    timeout: 5000,
  });
});
