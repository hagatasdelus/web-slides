import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

const open = (page: Page, path: string) => page.goto(`${base}${path}`);

test("lists the decks", async ({ page }) => {
  await open(page, "/");

  await expect(page.locator('.deck-list-link[href="/demo/"]')).toContainText(
    "Web Slide でつくる発表資料",
  );
});

test("serves every page as a file", async ({ request }) => {
  for (const path of ["/demo/1/index.html", "/demo/8/index.html", "/404.html"]) {
    const response = await request.get(`${base}${path}`);

    expect(response.status()).toBe(200);
  }
});

test("shows a deck page without a server", async ({ page }) => {
  const response = await open(page, "/demo/2/");

  expect(response?.status()).toBe(200);
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "2");
  await expect(page.locator(".slide.active")).toContainText("1 ファイルが 1 デッキ");
});

test("navigates without a server", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "/demo/1/");

  await page.keyboard.press("ArrowRight");

  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "2");
  expect(new URL(page.url()).pathname).toBe("/demo/2/");
  expect(errors).toEqual([]);
});

test("does not talk to the server", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("__current-slide")) {
      requests.push(request.url());
    }
  });
  await open(page, "/demo/2/");
  await page.waitForTimeout(600);

  expect(requests).toEqual([]);
});

test("leaves the notes screen and the state endpoint out", async ({ page }) => {
  expect((await open(page, "/demo/notes/2/"))?.status()).toBe(404);
  expect((await open(page, "/__current-slide"))?.status()).toBe(404);
});

test("serves the assets next to the html", async ({ request }) => {
  for (const path of [
    "/static/client.js",
    "/static/client.css",
    "/fonts/noto-sans/NotoSansJP-Regular.woff2",
    "/images/sample.svg",
    "/telop/demo.json",
  ]) {
    const response = await request.get(`${base}${path}`);

    expect(response.status(), path).toBe(200);
  }
});
