import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

const pages = ["/", "/demo/2/", "/404.html"];

test("carries the stylesheet inside each page", async ({ request }) => {
  for (const path of pages) {
    const html = await (await request.get(`${base}${path}`)).text();

    expect(html, path).toContain("<style>");
    expect(html, path).toContain(".slide");
    expect(html, path).not.toContain('rel="stylesheet"');
  }
});

test("is styled before any script runs", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto(`${base}/demo/2/`);

  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(16, 16, 20)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(244, 244, 245)");
  await expect(page.locator(".stage")).toHaveCSS("position", "fixed");

  await context.close();
});

test("keeps the notes screen out of the export", async ({ request }) => {
  const response = await request.get(`${base}/demo/notes/2/`);

  expect(response.status()).toBe(404);
});
