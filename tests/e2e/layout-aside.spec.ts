import { expect, test } from "./fixtures.ts";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
];

for (const viewport of viewports) {
  test(`keeps the figure beside the text at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/demo/4/");

    const placement = await page.evaluate(() => {
      const body = document.querySelector('.slide[data-page="4"] .slide-body');
      const aside = body?.querySelector<HTMLElement>(".slide-aside");
      const text = body?.querySelector("ul");
      if (
        body === null ||
        aside === null ||
        aside === undefined ||
        text === null ||
        text === undefined
      ) {
        return undefined;
      }
      const bodyBox = body.getBoundingClientRect();
      const asideBox = aside.getBoundingClientRect();
      const textBox = text.getBoundingClientRect();
      return {
        beside: asideBox.left >= textBox.right - 2,
        inside:
          asideBox.top >= bodyBox.top - 1 &&
          asideBox.bottom <= bodyBox.bottom + 1 &&
          asideBox.right <= bodyBox.right + 1,
        overflow: body.scrollHeight - body.clientHeight,
      };
    });

    expect(placement).toBeDefined();
    expect(placement?.beside).toBe(true);
    expect(placement?.inside).toBe(true);
    expect(placement?.overflow).toBeLessThanOrEqual(1);
  });
}
