import { expect, test } from "./fixtures.ts";

const CAPTIONS = {
  none: undefined,
  short: "短い",
  long: "とても長いキャプションとても長いキャプションとても長いキャプションとても長いキャプション",
  unbroken: `https://example.com/${"a".repeat(120)}`,
};
const LAYOUTS = ["default", "center", "left", "right", "wide"];

type Measurement = {
  width: number;
  height: number;
  imageCenter: number;
  imageTop: number;
  imageBottom: number;
  captionCenter: number | null;
  captionTop: number | null;
  captionBottom: number | null;
  captionWidth: number | null;
  captionLeft: number | null;
  captionRight: number | null;
  captionLineCenter: number | null;
  captionLineLeft: number | null;
  captionLineRight: number | null;
  captionTextAlign: string | null;
  captionLineTextAlign: string | null;
  columnLeft: number;
  columnRight: number;
  columnTop: number;
  columnBottom: number;
};

const measure = (page: import("@playwright/test").Page) =>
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
        const captionLine = document.createElement("span");
        captionLine.textContent = caption;
        figcaption.append(captionLine);
        figure.append(img, figcaption);
        return figure;
      };

      for (const layout of layouts) {
        slide.className = layout === "default" ? "slide active" : `slide active ${layout}`;
        results[layout] = {};
        for (const [name, caption] of Object.entries(captions)) {
          body.innerHTML = "";
          if (layout === "right" || layout === "left") {
            const main = document.createElement("div");
            main.className = "slide-main";
            main.innerHTML =
              layout === "left"
                ? "<h2>左に図、右に文章</h2><ul><li>本文</li></ul>"
                : "<h2>左に文章、右に図</h2><ul><li>本文</li></ul>";
            const aside = document.createElement("div");
            aside.className = "slide-aside";
            aside.append(makeFigure(caption));
            body.append(...(layout === "left" ? [aside, main] : [main, aside]));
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
          const bodyRect = body.getBoundingClientRect();
          const column =
            layout === "right" || layout === "left" ? body.querySelector(".slide-aside") : body;
          const columnRect = column?.getBoundingClientRect() ?? bodyRect;
          const figcaption = body.querySelector("figcaption");
          const captionRect = figcaption?.getBoundingClientRect();
          const captionLine = figcaption?.querySelector("span");
          const captionLineRect = captionLine?.getBoundingClientRect();
          results[layout][name] = {
            width: rect.width,
            height: rect.height,
            imageCenter: rect.left + rect.width / 2,
            imageTop: rect.top,
            imageBottom: rect.bottom,
            captionCenter: captionRect ? captionRect.left + captionRect.width / 2 : null,
            captionTop: captionRect ? captionRect.top : null,
            captionBottom: captionRect ? captionRect.bottom : null,
            captionWidth: captionRect ? captionRect.width : null,
            captionLeft: captionRect ? captionRect.left : null,
            captionRight: captionRect ? captionRect.right : null,
            captionLineCenter: captionLineRect
              ? captionLineRect.left + captionLineRect.width / 2
              : null,
            captionLineLeft: captionLineRect ? captionLineRect.left : null,
            captionLineRight: captionLineRect ? captionLineRect.right : null,
            captionTextAlign: figcaption ? getComputedStyle(figcaption).textAlign : null,
            captionLineTextAlign: captionLine ? getComputedStyle(captionLine).textAlign : null,
            columnLeft: columnRect.left,
            columnRight: columnRect.right,
            columnTop: columnRect.top,
            columnBottom: columnRect.bottom,
          };
        }
      }

      body.innerHTML = original;
      slide.className = "slide active";
      return results;
    },
    { layouts: LAYOUTS, captions: CAPTIONS },
  );

const openDemo = async (page: import("@playwright/test").Page) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
};

test("keeps image size independent of caption length in every layout", async ({ page }) => {
  await openDemo(page);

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
  await openDemo(page);

  const measured = await measure(page);
  for (const layout of LAYOUTS) {
    for (const caption of ["short", "long", "unbroken"]) {
      const current = measured[layout]?.[caption];
      expect(current?.captionCenter).not.toBeNull();
      expect(current?.captionCenter).toBeCloseTo(current?.imageCenter ?? 0, 0);
      expect(current?.captionLineCenter).toBeCloseTo(current?.imageCenter ?? 0, 0);
      expect(current?.captionTop).toBeGreaterThanOrEqual(current?.imageBottom ?? 0);
      expect(current?.captionTextAlign).toBe("center");
      expect(current?.captionLineTextAlign).toBe("left");
      expect(current?.captionLeft).toBeGreaterThanOrEqual((current?.columnLeft ?? 0) - 1);
      expect(current?.captionRight).toBeLessThanOrEqual((current?.columnRight ?? 0) + 1);
      expect(current?.captionLineLeft).toBeGreaterThanOrEqual((current?.columnLeft ?? 0) - 1);
      expect(current?.captionLineRight).toBeLessThanOrEqual((current?.columnRight ?? 0) + 1);
      expect(current?.imageTop).toBeGreaterThanOrEqual((current?.columnTop ?? 0) - 1);
      expect(current?.captionBottom).toBeLessThanOrEqual((current?.columnBottom ?? 0) + 1);
    }
  }
});

test("caps the caption width at 1.1 times the image width in every layout", async ({ page }) => {
  await openDemo(page);

  const measured = await measure(page);
  for (const layout of LAYOUTS) {
    for (const caption of ["short", "long", "unbroken"]) {
      const current = measured[layout]?.[caption];
      expect(current?.captionWidth).not.toBeNull();
      expect(current?.captionWidth).toBeLessThanOrEqual((current?.width ?? 0) * 1.1 + 1);
    }
  }
});

test.describe("vertical images on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("keeps vertical images at their intrinsic aspect ratio in default and wide layouts", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/demo/2/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);

    const figures = await page.evaluate(async () => {
      const slide = document.querySelector(".slide.active");
      const body = slide?.querySelector(".slide-body");
      if (slide === null || slide === undefined || body === null || body === undefined) {
        throw new Error("the active slide is missing");
      }
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 300;
      canvas.getContext("2d")?.fillRect(0, 0, 480, 300);
      const sources = [
        ["svg", "/images/sample.svg"],
        ["raster", canvas.toDataURL()],
      ] as const;
      const results: { label: string; ratio: number; maxHeight: string }[] = [];
      for (const className of ["slide active", "slide active wide"]) {
        for (const [sourceName, src] of sources) {
          slide.className = className;
          body.innerHTML = "";
          const figure = document.createElement("figure");
          const img = document.createElement("img");
          img.src = src;
          img.alt = "";
          const figcaption = document.createElement("figcaption");
          const captionLine = document.createElement("span");
          captionLine.textContent = "キャプション";
          figcaption.append(captionLine);
          figure.append(img, figcaption);
          body.append(figure);
          if (!img.complete) {
            await new Promise((resolve, reject) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", reject, { once: true });
            });
          }
          await img.decode();
          const rect = img.getBoundingClientRect();
          results.push({
            label: `${className} ${sourceName}`,
            ratio: rect.width / rect.height,
            maxHeight: getComputedStyle(img).maxHeight,
          });
        }
      }
      return results;
    });

    for (const figure of figures) {
      expect(figure.ratio, figure.label).toBeCloseTo(480 / 300, 1);
      expect(figure.maxHeight, figure.label).toBe("none");
    }
  });

  test("keeps vertical image size consistent with and without a caption", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/demo/2/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);

    const sizes = await page.evaluate(async () => {
      const slide = document.querySelector(".slide.active");
      const body = slide?.querySelector(".slide-body");
      if (slide === null || slide === undefined || body === null || body === undefined) {
        throw new Error("the active slide is missing");
      }
      const results: Record<string, Record<string, { width: number; height: number }>> = {};
      for (const layout of ["default", "center"]) {
        slide.className = layout === "default" ? "slide active" : `slide active ${layout}`;
        results[layout] = {};
        for (const kind of ["bare", "captioned"]) {
          body.innerHTML = "";
          const img = document.createElement("img");
          img.src = "/images/sample.svg";
          img.alt = "";
          img.loading = "lazy";
          if (kind === "bare") {
            body.append(img);
          } else {
            const figure = document.createElement("figure");
            const figcaption = document.createElement("figcaption");
            const captionLine = document.createElement("span");
            captionLine.textContent = "短い";
            figcaption.append(captionLine);
            figure.append(img, figcaption);
            body.append(figure);
          }
          if (!img.complete) {
            await new Promise((resolve, reject) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", reject, { once: true });
            });
          }
          await img.decode();
          const rect = img.getBoundingClientRect();
          results[layout]![kind] = { width: rect.width, height: rect.height };
        }
      }
      return results;
    });

    for (const layout of ["default", "center"]) {
      expect(sizes[layout]?.bare?.width).toBeCloseTo(sizes[layout]?.captioned?.width ?? 0, 1);
      expect(sizes[layout]?.bare?.height).toBeCloseTo(sizes[layout]?.captioned?.height ?? 0, 1);
    }
  });
});

test("keeps nested images within their parent width", async ({ page }) => {
  await openDemo(page);

  const fits = await page.evaluate(async () => {
    const body = document.querySelector(".slide.active .slide-body");
    if (body === null) {
      throw new Error("the active slide body is missing");
    }
    body.innerHTML = "";
    const blockquote = document.createElement("blockquote");
    const img = document.createElement("img");
    img.src = "/images/sample.svg";
    img.alt = "";
    img.style.width = "2000px";
    blockquote.append(img);
    body.append(blockquote);
    if (!img.complete) {
      await new Promise((resolve, reject) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", reject, { once: true });
      });
    }
    await img.decode();
    const style = getComputedStyle(blockquote);
    const available =
      blockquote.getBoundingClientRect().width -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight) -
      Number.parseFloat(style.borderLeftWidth) -
      Number.parseFloat(style.borderRightWidth);
    return img.getBoundingClientRect().width <= available + 1;
  });

  expect(fits).toBe(true);
});

test.describe("nested figure captions on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("keeps nested figure captions within their parent width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/demo/2/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);

    const fits = await page.evaluate(async () => {
      const slide = document.querySelector(".slide.active");
      const body = slide?.querySelector(".slide-body");
      if (slide === null || slide === undefined || body === null || body === undefined) {
        throw new Error("the active slide is missing");
      }
      const results: boolean[] = [];
      for (const className of ["slide active", "slide active center"]) {
        slide.className = className;
        body.innerHTML = "";
        const blockquote = document.createElement("blockquote");
        const figure = document.createElement("figure");
        const img = document.createElement("img");
        img.src = "/images/sample.svg";
        img.alt = "";
        const figcaption = document.createElement("figcaption");
        const captionLine = document.createElement("span");
        captionLine.textContent = "とても長いキャプション".repeat(8);
        figcaption.append(captionLine);
        figure.append(img, figcaption);
        blockquote.append(figure);
        body.append(blockquote);
        if (!img.complete) {
          await new Promise((resolve, reject) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", reject, { once: true });
          });
        }
        await img.decode();
        const style = getComputedStyle(blockquote);
        const rect = blockquote.getBoundingClientRect();
        const left =
          rect.left +
          Number.parseFloat(style.borderLeftWidth) +
          Number.parseFloat(style.paddingLeft);
        const right =
          rect.right -
          Number.parseFloat(style.borderRightWidth) -
          Number.parseFloat(style.paddingRight);
        const captionRect = figcaption.getBoundingClientRect();
        results.push(
          rect.width > 100 && captionRect.left >= left - 1 && captionRect.right <= right + 1,
        );
      }
      return results;
    });

    expect(fits).toEqual([true, true]);
  });
});

test("keeps the first image visible when a wide slide has multiple images", async ({ page }) => {
  await openDemo(page);

  const visible = await page.evaluate(async () => {
    const slide = document.querySelector(".slide.active");
    const body = slide?.querySelector(".slide-body");
    if (slide === null || slide === undefined || body === null || body === undefined) {
      throw new Error("the active slide is missing");
    }
    slide.className = "slide active wide";
    body.innerHTML = "";
    const images = [0, 1].map(() => {
      const img = document.createElement("img");
      img.src = "/images/sample.svg";
      img.alt = "";
      body.append(img);
      return img;
    });
    for (const img of images) {
      if (!img.complete) {
        await new Promise((resolve, reject) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", reject, { once: true });
        });
      }
      await img.decode();
    }
    return images[0]!.getBoundingClientRect().top >= body.getBoundingClientRect().top - 1;
  });

  expect(visible).toBe(true);
});

test("keeps the image top visible when a wide image-only caption wraps to three lines", async ({
  page,
}) => {
  await openDemo(page);

  const result = await page.evaluate(async () => {
    const slide = document.querySelector(".slide.active");
    const body = slide?.querySelector(".slide-body");
    if (slide === null || slide === undefined || body === null || body === undefined) {
      throw new Error("the active slide is missing");
    }
    slide.className = "slide active wide";
    body.innerHTML = "";
    const figure = document.createElement("figure");
    const img = document.createElement("img");
    img.src = "/images/sample.svg";
    img.alt = "";
    const figcaption = document.createElement("figcaption");
    const captionLine = document.createElement("span");
    captionLine.textContent =
      "とても長いキャプションとても長いキャプションとても長いキャプションとても長いキャプション".repeat(
        4,
      );
    figcaption.append(captionLine);
    figure.append(img, figcaption);
    body.append(figure);
    if (!img.complete) {
      await new Promise((resolve, reject) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", reject, { once: true });
      });
    }
    await img.decode();
    const range = document.createRange();
    range.selectNodeContents(captionLine);
    return {
      lines: range.getClientRects().length,
      visible: img.getBoundingClientRect().top >= body.getBoundingClientRect().top - 1,
    };
  });

  expect(result.lines).toBe(3);
  expect(result.visible).toBe(true);
});

test("keeps images and text inside a wide slide at every viewport", async ({ page }) => {
  const viewports = [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
    { width: 3808, height: 2076 },
  ];
  const heading = "<h2>ターミナルの UI は「設定ファイル」そのもの</h2>";
  const text = `<ul>
    <li>見た目・操作・振る舞いのすべてが設定に書ける → 不満があればすぐ設定を書き換えられる</li>
    <li>だから「使う」と「直す」を同じ場所で行える</li>
  </ul>`;
  const caption = `<figcaption><span>ターミナルエミュレータは GUI の中で CLI を表示・操作するソフト。設定ファイルが表示もキー操作も決める。</span></figcaption>`;
  const scenarios = [
    { name: "bare svg", html: `${heading}<img src="/images/sample.svg" alt="">${text}` },
    {
      name: "captioned svg",
      html: `${heading}<figure><img src="/images/sample.svg" alt="">${caption}</figure>${text}`,
    },
    {
      name: "nested svg in blockquote",
      html: `${heading}<blockquote><p>引用の説明文</p><p><img src="/images/sample.svg" alt=""></p></blockquote>${text}`,
    },
    { name: "bare raster image", html: `${heading}<img src="__RASTER__" alt="">${text}` },
    {
      name: "captioned raster image",
      html: `${heading}<figure><img src="__RASTER__" alt="">${caption}</figure>${text}`,
    },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/demo/2/");
    await expect(page.locator('html[data-client="ready"]')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);

    for (const scenario of scenarios) {
      const overflow = await page.evaluate(
        async ({ html }) => {
          const slide = document.querySelector(".slide.active");
          const body = slide?.querySelector(".slide-body");
          if (slide === null || slide === undefined || body === null || body === undefined) {
            throw new Error("the active slide is missing");
          }
          slide.className = "slide active wide";
          const canvas = document.createElement("canvas");
          canvas.width = 1600;
          canvas.height = 1200;
          canvas.getContext("2d")?.fillRect(0, 0, 1600, 1200);
          body.innerHTML = html.replace("__RASTER__", canvas.toDataURL());
          const images = [...body.querySelectorAll("img")];
          if (images.length === 0) {
            throw new Error("the injected image is missing");
          }
          await Promise.all(
            images.map(async (img) => {
              if (!img.complete) {
                const { promise, resolve, reject } = Promise.withResolvers<void>();
                img.addEventListener("load", () => resolve(), { once: true });
                img.addEventListener("error", () => reject(new Error("the image failed to load")), {
                  once: true,
                });
                await promise;
              }
              await img.decode();
            }),
          );
          const { promise: nextFrame, resolve: resolveFrame } = Promise.withResolvers<void>();
          requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame()));
          await nextFrame;
          const bodyRect = body.getBoundingClientRect();
          const lastRect = body.lastElementChild?.getBoundingClientRect();
          return {
            body: body.scrollHeight - body.clientHeight,
            last: lastRect ? lastRect.bottom - bodyRect.bottom : null,
          };
        },
        { html: scenario.html },
      );

      const label = `${viewport.width}x${viewport.height} ${scenario.name}`;
      expect(overflow.body, `${label} body overflow`).toBeLessThanOrEqual(1);
      expect(overflow.last, `${label} last child overflow`).toBeLessThanOrEqual(1);
    }
  }
});

test("applies SVG sizing to URLs with fragments and data URLs", async ({ page }) => {
  await openDemo(page);

  const sizes = await page.evaluate(async () => {
    const body = document.querySelector(".slide.active .slide-body");
    if (body === null) {
      throw new Error("the active slide body is missing");
    }
    const dataUrl = `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300"><rect width="480" height="300"/></svg>',
    )}`;
    const results: { width: number; height: number; ratio: number }[] = [];
    for (const src of ["/images/sample.svg#fragment", dataUrl]) {
      body.innerHTML = "";
      const figure = document.createElement("figure");
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      const figcaption = document.createElement("figcaption");
      const captionLine = document.createElement("span");
      captionLine.textContent = "キャプション";
      figcaption.append(captionLine);
      figure.append(img, figcaption);
      body.append(figure);
      if (!img.complete) {
        await new Promise((resolve, reject) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", reject, { once: true });
        });
      }
      await img.decode();
      const rect = img.getBoundingClientRect();
      results.push({
        width: rect.width,
        height: rect.height,
        ratio: rect.width / rect.height,
      });
    }
    return results;
  });

  for (const size of sizes) {
    expect(size.width).toBeGreaterThan(1);
    expect(size.height).toBeGreaterThan(300);
    expect(size.ratio).toBeCloseTo(480 / 300, 1);
  }
});
