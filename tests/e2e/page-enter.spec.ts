import { expect, test } from "./fixtures.ts";

type Entering = { page: number; start: number };

const readEntering = async (page: import("playwright").Page): Promise<Entering | undefined> =>
  page.evaluate(() => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    if (slide === null) {
      return undefined;
    }

    const animation = slide.getAnimations()[0];
    if (animation === undefined || animation.startTime === null) {
      return undefined;
    }

    return { page: Number(slide.dataset.page), start: Number(animation.startTime) };
  });

const waitForPage = async (
  page: import("playwright").Page,
  expected: number,
): Promise<Entering> => {
  let seen: Entering | undefined;
  await expect
    .poll(async () => {
      seen = await readEntering(page);
      return seen?.page;
    })
    .toBe(expected);

  if (seen === undefined) {
    throw new Error(`page ${expected} never became active`);
  }

  return seen;
};

test("fades the page in from below with the specified motion", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/1/");
  await expect.poll(() => page.locator(".slide.active").count()).toBe(1);

  const motion = await page.evaluate(() => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    const animation = slide?.getAnimations()[0];
    const style = slide === null ? undefined : getComputedStyle(slide);
    const effect = animation?.effect as KeyframeEffect | undefined;
    const frames = effect?.getKeyframes() ?? [];

    return {
      duration: style?.animationDuration,
      easing: style?.animationTimingFunction,
      iterations: effect?.getTiming().iterations,
      from: frames[0] as Keyframe | undefined,
      to: frames[1] as Keyframe | undefined,
      vh: window.innerHeight,
    };
  });

  expect(motion.duration).toBe("0.5s");
  expect(motion.easing).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
  expect(motion.iterations).toBe(1);
  expect(motion.from?.opacity).toBe("0");
  const [, offset] = String(motion.from?.translate).split(" ");
  expect(Number.parseFloat(offset ?? "")).toBeCloseTo(motion.vh * 0.02, 2);
  expect(String(motion.from?.translate).startsWith("0px ")).toBe(true);
  expect(motion.to?.opacity).toBe("1");
  expect(motion.to?.translate).toBe("0px");
});

test("restarts the fade in on every page change", async ({ page }) => {
  await page.goto("/demo/1/");

  const first = await waitForPage(page, 1);

  await page.keyboard.press("ArrowRight");
  const second = await waitForPage(page, 2);

  await page.keyboard.press("ArrowLeft");
  const back = await waitForPage(page, 1);

  await page.keyboard.press("ArrowRight");
  const again = await waitForPage(page, 2);

  expect(second.start).toBeGreaterThan(first.start);
  expect(back.start).toBeGreaterThan(second.start);
  expect(again.start).toBeGreaterThan(back.start);
});
