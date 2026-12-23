import { expect, test } from "./fixtures.ts";
import { openPresenter } from "./helpers.ts";

const MATH_PAGE = "/long-demo/50/";

test("renders inline, display and literal code math on the demo slide", async ({ page }) => {
  await openPresenter(page, MATH_PAGE);

  const slide = page.locator(".slide.active");

  await expect(slide.locator(".katex")).toHaveCount(2);
  await expect(slide.locator(".katex-mathml")).toHaveCount(2);
  await expect(slide.locator(".katex-display")).toHaveCount(1);
  await expect(slide.locator(".katex-error")).toHaveCount(0);
  await expect(slide.locator(".code-block code")).toContainText("$a + b$");
  await expect(slide.locator("p code")).toContainText("$x + y$");
});

test("loads the KaTeX fonts from the same origin", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await openPresenter(page, MATH_PAGE);
  await page.evaluate(() => document.fonts.ready);

  const loaded = await page.evaluate(async () => {
    const faces = await document.fonts.load('1em "KaTeX_Main"', "E = mc^2");
    const math = document.querySelector(".slide.active .katex");
    return {
      statuses: faces.map((face) => face.status),
      family: math === null ? "" : getComputedStyle(math).fontFamily,
    };
  });

  expect(loaded.statuses.length).toBeGreaterThan(0);
  expect(loaded.statuses.every((status) => status === "loaded")).toBe(true);
  expect(loaded.family).toContain("KaTeX_Main");

  const origin = new URL(page.url()).origin;
  expect(requests.every((url) => url.startsWith(origin))).toBe(true);
});

test("scales math with the body font and centers display math", async ({ page }) => {
  await openPresenter(page, MATH_PAGE);

  const metrics = await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>(".slide.active .slide-body");
    const math = document.querySelector<HTMLElement>(".slide.active .katex");
    const display = document.querySelector<HTMLElement>(".slide.active .katex-display");
    if (body === null || math === null || display === null) {
      throw new Error("math elements are missing");
    }

    const ratio =
      Number.parseFloat(getComputedStyle(math).fontSize) /
      Number.parseFloat(getComputedStyle(body).fontSize);
    body.style.fontSize = "40px";
    const scaled = Number.parseFloat(getComputedStyle(math).fontSize);
    body.style.removeProperty("font-size");

    const bodyRect = body.getBoundingClientRect();
    const displayRect = display.getBoundingClientRect();

    return {
      ratio,
      scaled,
      centerDelta: Math.abs(
        displayRect.left + displayRect.width / 2 - (bodyRect.left + bodyRect.width / 2),
      ),
    };
  });

  expect(metrics.scaled).toBeCloseTo(40 * metrics.ratio, 1);
  expect(metrics.centerDelta).toBeLessThanOrEqual(2);
});

test("keeps math readable in both themes", async ({ page }) => {
  await openPresenter(page, MATH_PAGE);

  const colors = await page.evaluate(() => {
    const read = () => {
      const math = document.querySelector<HTMLElement>(".slide.active .katex .mord");
      if (math === null) {
        throw new Error("math glyph is missing");
      }
      return getComputedStyle(math).color;
    };
    const dark = read();
    document.documentElement.dataset.theme = "light";
    const light = read();
    document.documentElement.dataset.theme = "dark";
    return { dark, light };
  });

  expect(colors.dark).toBe("rgb(244, 244, 245)");
  expect(colors.light).toBe("rgb(24, 24, 27)");
});

test("renders math in speaker notes", async ({ page }) => {
  await page.goto("/long-demo/notes/50/");

  const notes = page.locator(".notes-group:not([hidden]) .notes-frame-notes");

  await expect(notes.locator(".katex")).toHaveCount(1);
  await expect(notes).not.toContainText("$a^2 + b^2 = c^2$");
});
