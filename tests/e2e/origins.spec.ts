import { expect, test } from "./fixtures.ts";

const record = (page: import("@playwright/test").Page) => {
  const requests: { url: string; fromMain: boolean }[] = [];
  page.on("request", (request) =>
    requests.push({ url: request.url(), fromMain: request.frame() === page.mainFrame() }),
  );
  return requests;
};

const external = (requests: { url: string; fromMain: boolean }[], origin: string) =>
  requests.filter((request) => {
    if (request.url.startsWith("data:")) {
      return false;
    }

    try {
      return new URL(request.url).origin !== new URL(origin).origin;
    } catch {
      return true;
    }
  });

test("loads the audience page without leaving the origin", async ({ page, baseURL }) => {
  const requests = record(page);
  await page.goto("/demo/1/");
  await expect(page.locator(".slide.active")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  expect(requests.length).toBeGreaterThan(3);
  expect(external(requests, baseURL ?? "")).toEqual([]);
});

test("loads the notes page without leaving the origin", async ({ page, baseURL }) => {
  const requests = record(page);
  await page.goto("/demo/notes/1/");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  expect(requests.length).toBeGreaterThan(3);
  expect(external(requests, baseURL ?? "")).toEqual([]);
});
