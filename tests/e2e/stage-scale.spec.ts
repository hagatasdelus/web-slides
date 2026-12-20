import { expect, test } from "./fixtures.ts";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 844, height: 390 },
];

const expectedRoot = ({ width, height }: { width: number; height: number }) =>
  Math.max(16, Math.min(width * 0.0125, height * 0.02223));

test("uses the whole viewport and scales the text with it", async ({ page }) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/demo/2/");

    const metrics = await page.evaluate(() => {
      const stage = document.querySelector('.deck[data-mode="audience"]');
      const slide = document.querySelector(".slide.active");
      const body = document.querySelector(".slide.active .slide-body");
      if (stage === null || slide === null || body === null) {
        throw new Error("the stage was not rendered");
      }
      const rect = stage.getBoundingClientRect();
      const style = getComputedStyle(slide);
      return {
        width: rect.width,
        height: rect.height,
        root: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
        contentWidth:
          slide.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight),
        text: Number.parseFloat(getComputedStyle(body).fontSize),
      };
    });

    expect(metrics.width, `${viewport.width}x${viewport.height} width`).toBe(viewport.width);
    expect(metrics.height, `${viewport.width}x${viewport.height} height`).toBe(viewport.height);
    expect(metrics.root, `${viewport.width}x${viewport.height} root`).toBeCloseTo(
      expectedRoot(viewport),
      0,
    );
    expect(metrics.text, `${viewport.width}x${viewport.height} text`).toBeCloseTo(
      metrics.contentWidth * 0.026,
      0,
    );
  }
});
