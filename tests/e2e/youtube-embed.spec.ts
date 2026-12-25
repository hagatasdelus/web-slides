import { expect, test } from "./fixtures.ts";
import { openPresenter } from "./helpers.ts";

const YOUTUBE_IFRAME = `<iframe
  width="560"
  height="315"
  src="https://www.youtube.com/embed/0WMQPU_L5C8?si=CRdpJE0Uxty4R9FB"
  title="YouTube video player"
  frameborder="0"
  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
  referrerpolicy="strict-origin-when-cross-origin"
  allowfullscreen
  data-youtube-embed="true"
></iframe>`;

const OTHER_IFRAME =
  '<iframe width="300" height="150" src="https://example.com/embed?video=https://www.youtube.com/embed/0WMQPU_L5C8" title="Other"></iframe>';

const injectYoutubeIframe = (html: string, extra = "") =>
  html.replace(
    /(<section[^>]*data-page="3"[^>]*><div class="slide-body"><h2>[^<]*<\/h2>)/,
    `$1${YOUTUBE_IFRAME}${extra}`,
  );

const measure = async (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    const body = slide?.querySelector<HTMLElement>(".slide-body");
    const iframe = body?.querySelector<HTMLIFrameElement>('iframe[src*="youtube"]');
    if (slide == null || body == null || iframe == null) {
      throw new Error("the YouTube iframe is missing");
    }
    const slideRect = slide.getBoundingClientRect();
    const bodyRect = body.getBoundingClientRect();
    const iframeRect = iframe.getBoundingClientRect();
    return {
      slideWidth: slideRect.width,
      slideHeight: slideRect.height,
      bodyWidth: bodyRect.width,
      iframeWidth: iframeRect.width,
      iframeHeight: iframeRect.height,
    };
  });

test("scales a YouTube embed with the slide at 1280x720 and 1920x1080", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/^https:\/\/www\.youtube(?:-nocookie)?\.com\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
  );
  await page.route("**/demo/3/", async (route) => {
    const response = await route.fetch();
    const body = injectYoutubeIframe(await response.text());
    await route.fulfill({ response, body });
  });

  const sizes: { width: number; height: number }[] = [];
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await openPresenter(page, "/demo/3/");
    const metrics = await measure(page);
    const label = `${viewport.width}x${viewport.height}`;

    expect(metrics.iframeWidth, label).toBeGreaterThan(560);
    expect(metrics.iframeWidth, label).toBeCloseTo(metrics.bodyWidth, 1);
    expect(metrics.iframeHeight, label).toBeCloseTo((metrics.iframeWidth * 9) / 16, 1);
    expect(metrics.iframeWidth / metrics.slideWidth, label).toBeCloseTo(
      metrics.bodyWidth / metrics.slideWidth,
      3,
    );
    sizes.push({ width: metrics.iframeWidth, height: metrics.iframeHeight });
  }

  const [small, large] = sizes;
  expect(large?.width).toBeCloseTo((small?.width ?? 0) * (1920 / 1280), 1);
  expect(large?.height).toBeCloseTo((small?.height ?? 0) * (1080 / 720), 1);
  expect(errors).toEqual([]);
});

test("leaves a non-YouTube iframe at its own size", async ({ page }) => {
  await page.route(/^https:\/\/www\.youtube(?:-nocookie)?\.com\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
  );
  await page.route(/^https:\/\/example\.com\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
  );
  await page.route("**/demo/3/", async (route) => {
    const response = await route.fetch();
    const body = injectYoutubeIframe(await response.text(), OTHER_IFRAME);
    await route.fulfill({ response, body });
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/3/");

  const box = await page.locator('.slide.active iframe[src*="example.com"]').boundingBox();

  expect(box?.width).toBeCloseTo(300, 1);
  expect(box?.height).toBeCloseTo(150, 1);
});
