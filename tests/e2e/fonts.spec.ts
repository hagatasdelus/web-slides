import { expect, test } from "./fixtures.ts";

const fontFiles = [
  "/fonts/noto-sans/NotoSansJP-Regular.woff2",
  "/fonts/noto-sans/NotoSansJP-SemiBold.woff2",
  "/fonts/noto-sans/NotoSansJP-ExtraBold.woff2",
  "/fonts/noto-sans/OFL.txt",
  "/fonts/noto-sans/SOURCE.txt",
];

test("serves the Noto Sans JP font files and licences", async ({ request }) => {
  for (const file of fontFiles) {
    const response = await request.get(file);

    expect(response.status(), file).toBe(200);
    expect((await response.body()).byteLength, file).toBeGreaterThan(0);
  }
});

test("draws inline code with SF Mono Square and system fallbacks", async ({ page }) => {
  await page.goto("/demo/2/");

  const family = await page
    .locator(".slide.active code")
    .first()
    .evaluate((element) => getComputedStyle(element).fontFamily);

  expect(family).toContain("SF Mono Square");
  expect(family).toContain("ui-monospace");
  expect(family).toContain("monospace");
  expect(family).toContain("-apple-system");
});

test("loads the title slide weights", async ({ page }) => {
  await page.goto("/demo/1/");
  await page.evaluate(() => document.fonts.ready);

  const loadedFaces = await page.evaluate(async () =>
    Promise.all(
      [600, 800].map(async (weight) => {
        const faces = await document.fonts.load(`${weight} 16px "Noto Sans JP"`, "あ");
        return {
          check: document.fonts.check(`${weight} 16px "Noto Sans JP"`),
          statuses: faces.map((face) => face.status),
        };
      }),
    ),
  );

  for (const { check, statuses } of loadedFaces) {
    expect(statuses.length).toBeGreaterThan(0);
    expect(statuses.every((status) => status === "loaded")).toBe(true);
    expect(check).toBe(true);
  }

  const result = await page.locator(".slide.active").evaluate((element) => {
    const heading = element.querySelector(".title-heading");
    return {
      family: heading === null ? "" : getComputedStyle(heading).fontFamily,
      weights: [".title-heading", ".title-description", ".title-author"].map((selector) => {
        const target = element.querySelector(selector);
        return target === null ? null : getComputedStyle(target).fontWeight;
      }),
    };
  });

  expect(result.family).toContain("Toppan Bunkyu Midashi Gothic");
  expect(result.weights).toEqual(["800", "600", "600"]);
});

test("still shows the text when the fonts fail", async ({ page }) => {
  await page.route("**/fonts/**", (route) => route.abort());
  await page.goto("/demo/2/");

  await expect(page.locator(".slide.active")).toContainText("1 ファイルが 1 デッキ");
});
