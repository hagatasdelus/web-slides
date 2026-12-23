import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

test("ships math markup, styles and fonts in the static export", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.goto(`${base}/long-demo/50/`);

  const slide = page.locator(".slide.active");

  await expect(slide.locator(".katex")).toHaveCount(2);
  await expect(slide.locator(".katex-mathml")).toHaveCount(2);
  await expect(slide.locator(".katex-display")).toHaveCount(1);
  await expect(slide.locator(".katex-error")).toHaveCount(0);
  await expect(slide.locator(".code-block code")).toContainText("$a + b$");

  const html = await (await page.request.get(`${base}/long-demo/50/`)).text();
  expect(html).toContain("<style>");
  expect(html).toContain("KaTeX_Main");
  expect(html).not.toContain("cdn.jsdelivr");
  expect(html).not.toContain("cdnjs");

  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(async () => {
    const faces = await document.fonts.load('1em "KaTeX_Main"', "E = mc^2");
    return faces.map((face) => face.status);
  });
  expect(loaded.length).toBeGreaterThan(0);
  expect(loaded.every((status) => status === "loaded")).toBe(true);

  expect(requests.every((url) => url.startsWith(base))).toBe(true);
});

test("serves the KaTeX font files from the static export", async ({ request }) => {
  const html = await (await request.get(`${base}/long-demo/50/`)).text();
  const fontUrls = [...html.matchAll(/url\(([^)]*KaTeX[^)]*)\)/g)].map((match) =>
    (match[1] ?? "").replace(/["']/g, ""),
  );

  expect(fontUrls.length).toBeGreaterThan(0);
  for (const url of fontUrls) {
    expect(url.startsWith("/")).toBe(true);
    const response = await request.get(`${base}${url}`);
    expect(response.status(), url).toBe(200);
    expect((await response.body()).byteLength, url).toBeGreaterThan(0);
  }
});
