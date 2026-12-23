import { expect, test } from "./fixtures.ts";

const CAPTIONS = {
  none: undefined,
  short: "短い",
  long: "とても長いキャプションとても長いキャプションとても長いキャプションとても長いキャプション",
};
const LAYOUTS = ["default", "center", "right", "wide"];
const ALIGN_LAYOUTS = LAYOUTS;

type Measurement = {
  width: number;
  height: number;
  imageCenter: number;
  imageBottom: number;
  captionCenter: number | null;
  captionTop: number | null;
  captionTextAlign: string | null;
};

const measure = (page: import("@playwright/test").Page, layouts = LAYOUTS) =>
  page.evaluate(
    async ({ layouts, captions }) => {
      const slide = document.querySelector(".slide.active");
      const body = slide?.querySelector(".slide-body");
      if (slide === null || body === null || body === undefined) {
        throw new Error("the active slide is missing");
      }
      const original = body.innerHTML;
      const results: Record<string, Record<string, Measurement>> = {};

      const makeFigure = (caption: string | undefined) => {
        const img = document.createElement("img");
        img.src = "/images/sample.svg";
        img.alt = "";
        img.loading = "lazy";
        if (caption === undefined) {
          return img;
        }
        const figure = document.createElement("figure");
        const figcaption = document.createElement("figcaption");
        figcaption.textContent = caption;
        figure.append(img, figcaption);
        return figure;
      };

      for (const layout of layouts) {
        slide.className = layout === "default" ? "slide active" : `slide active ${layout}`;
        results[layout] = {};
        for (const [name, caption] of Object.entries(captions)) {
          body.innerHTML = "";
          if (layout === "right") {
            const main = document.createElement("div");
            main.className = "slide-main";
            main.innerHTML = "<h2>左に文章、右に図</h2><ul><li>本文</li></ul>";
            const aside = document.createElement("div");
            aside.className = "slide-aside";
            aside.append(makeFigure(caption));
            body.append(main, aside);
          } else {
            body.append(makeFigure(caption));
          }

          const img = body.querySelector("img");
          if (img === null) {
            throw new Error("the image is missing");
          }
          if (!img.complete) {
            await new Promise((resolve, reject) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", reject, { once: true });
            });
          }
          await img.decode();
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );

          const rect = img.getBoundingClientRect();
          const figcaption = body.querySelector("figcaption");
          const captionRect = figcaption?.getBoundingClientRect();
          results[layout][name] = {
            width: rect.width,
            height: rect.height,
            imageCenter: rect.left + rect.width / 2,
            imageBottom: rect.bottom,
            captionCenter: captionRect ? captionRect.left + captionRect.width / 2 : null,
            captionTop: captionRect ? captionRect.top : null,
            captionTextAlign: figcaption ? getComputedStyle(figcaption).textAlign : null,
          };
        }
      }

      body.innerHTML = original;
      slide.className = "slide active";
      return results;
    },
    { layouts, captions: CAPTIONS },
  );

test("keeps image size independent of caption length in every layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);

  const measured = await measure(page);
  for (const layout of LAYOUTS) {
    const base = measured[layout]?.short;
    expect(base).toBeDefined();
    for (const caption of Object.keys(CAPTIONS)) {
      const current = measured[layout]?.[caption];
      expect(current?.width).toBeCloseTo(base?.width ?? 0, 0);
      expect(current?.height).toBeCloseTo(base?.height ?? 0, 0);
    }
  }
});

test("centers the caption below the image in every layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);

  const measured = await measure(page, ALIGN_LAYOUTS);
  for (const layout of ALIGN_LAYOUTS) {
    for (const caption of ["short", "long"]) {
      const current = measured[layout]?.[caption];
      expect(current?.captionCenter).not.toBeNull();
      expect(current?.captionCenter).toBeCloseTo(current?.imageCenter ?? 0, 0);
      expect(current?.captionTop).toBeGreaterThanOrEqual(current?.imageBottom ?? 0);
      expect(current?.captionTextAlign).toBe("center");
    }
  }
});
