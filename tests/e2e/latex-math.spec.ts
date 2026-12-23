import katex from "katex";

import { expect, test } from "./fixtures.ts";
import { openPresenter } from "./helpers.ts";

const MATH_PAGE = "/long-demo/50/";
const CONVOLUTION_TEX = String.raw`s(i,j,c_2)=\sum_{c_1 \in \{C_1\}}\sum_{(k,l)\in \mathcal{N}} w(k,l,c_1,c_2)\,x(i+k,j+l,c_1)+b(c_2)`;
const CLIP_VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3440, height: 1440 },
  { width: 844, height: 390 },
];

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

test("keeps sum limits visible when tall slide content squeezes display math", async ({ page }) => {
  const displayHtml = katex.renderToString(CONVOLUTION_TEX, {
    displayMode: true,
    output: "htmlAndMathml",
  });

  for (const viewport of CLIP_VIEWPORTS) {
    const label = `${viewport.width}x${viewport.height}`;
    await page.setViewportSize(viewport);
    await openPresenter(page, MATH_PAGE);

    await page.evaluate((html) => {
      const slide = document.querySelector(".slide.active");
      if (slide === null) {
        throw new Error("the active slide is missing");
      }
      const body = slide.querySelector(".slide-body");
      if (body === null) {
        throw new Error("the active slide body is missing");
      }
      slide.classList.add("wide");
      body.innerHTML = `<h2>The convolution equation</h2>${html}<figure><img src="/images/sample.svg" alt=""><figcaption>caption</figcaption></figure>`;
    }, displayHtml);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );

    const metrics = await page.evaluate(() => {
      const display = document.querySelector<HTMLElement>(".slide.active .katex-display");
      if (display === null) {
        throw new Error("display math is missing");
      }
      const displayRect = display.getBoundingClientRect();
      let lowestBottom = -Infinity;
      for (const node of display.querySelectorAll("*")) {
        const rect = node.getBoundingClientRect();
        if (rect.height === 0 && rect.width === 0) {
          continue;
        }
        lowestBottom = Math.max(lowestBottom, rect.bottom);
      }
      return {
        height: displayRect.height,
        clippedBelow: Math.max(0, lowestBottom - displayRect.bottom),
      };
    });

    expect(metrics.height, label).toBeGreaterThan(0);
    expect(metrics.clippedBelow, label).toBeLessThanOrEqual(1);
  }
});

test("renders math in speaker notes", async ({ page }) => {
  await page.goto("/long-demo/notes/50/");

  const notes = page.locator(".notes-group:not([hidden]) .notes-frame-notes");

  await expect(notes.locator(".katex")).toHaveCount(1);
  await expect(notes).not.toContainText("$a^2 + b^2 = c^2$");
});
