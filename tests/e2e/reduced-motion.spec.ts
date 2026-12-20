import { expect, test } from "./fixtures.ts";

test.use({ reducedMotion: "reduce" });

test("switches pages without a transition", async ({ page }) => {
  await page.goto("/demo/2/");

  const metrics = await page.locator(".slide.active").evaluate((element) => {
    const style = getComputedStyle(element);
    return { transition: style.transitionDuration, animation: style.animationName };
  });

  expect(metrics.transition).toBe("0s");
  expect(metrics.animation).toBe("none");
});

test("moves the progress bar without an animation", async ({ page }) => {
  await page.goto("/demo/2/");

  const duration = await page
    .locator(".progress")
    .evaluate((element) => getComputedStyle(element).transitionDuration);

  expect(duration).toBe("0s");
});

test("does not animate the telop", async ({ page }) => {
  await page.goto("/demo/2/");

  const line = page.locator("[data-telop-line]");
  const before = await line.evaluate((element) => {
    const style = getComputedStyle(element);
    return { animation: style.animationName, left: element.getBoundingClientRect().left };
  });

  await page.waitForTimeout(300);

  const after = await line.evaluate((element) => element.getBoundingClientRect().left);

  expect(before.animation).toBe("none");
  expect(before.left).toBeLessThan(40);
  expect(after).toBe(before.left);
});
