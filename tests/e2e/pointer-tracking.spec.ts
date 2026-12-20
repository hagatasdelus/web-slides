import { expect, test } from "./fixtures.ts";

import { openPresenter } from "./helpers.ts";

const dot = (page: import("@playwright/test").Page) => page.locator(".pointer-dot");

type Point = { x: number; y: number };

const dotCenter = (page: import("@playwright/test").Page): Promise<Point> =>
  dot(page).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });

test("shows the dot on the first move", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/2/");
  await expect(dot(page)).toBeHidden();

  await page.mouse.move(400, 300);

  await expect(dot(page)).toBeVisible();
  await expect
    .poll(async () => {
      const center = await dotCenter(page);
      return Math.abs(center.x - 400) <= 2 && Math.abs(center.y - 300) <= 2;
    })
    .toBe(true);
});

test("keeps up with a moving cursor", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/2/");

  for (const step of [200, 500, 900, 1100]) {
    await page.mouse.move(step, 400);
    await expect
      .poll(async () => Math.abs((await dotCenter(page)).x - step), { timeout: 3000 })
      .toBeLessThanOrEqual(2);
  }
});

type Send = { at: number; pointer: Point | null };

const trackSends = (page: import("@playwright/test").Page) =>
  page.addInitScript(() => {
    const original = window.fetch.bind(window);
    const sends: { at: number; pointer: { x: number; y: number } | null }[] = [];
    (window as unknown as { __sends: typeof sends }).__sends = sends;
    const tracked = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const body = typeof init?.body === "string" ? init.body : "";
      if (body.includes('"pointer"')) {
        const parsed = JSON.parse(body) as { pointer: { x: number; y: number } | null };
        sends.push({ at: performance.now(), pointer: parsed.pointer });
      }
      return original(input, init);
    }) as unknown as typeof fetch;

    window.fetch = Object.assign(tracked, { preconnect: original.preconnect });
  });

test("sends at most ten updates per second and the final position", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await trackSends(page);
  await openPresenter(page, "/demo/2/");

  for (let index = 0; index < 20; index += 1) {
    await page.mouse.move(300 + index * 10, 300);
    await page.waitForTimeout(12);
  }
  await page.waitForTimeout(400);

  const sends = await page.evaluate(
    () => (window as unknown as { __sends: Send[] }).__sends as Send[],
  );
  const moves = sends.filter((entry) => entry.pointer !== null);
  expect(moves.length).toBeGreaterThan(1);

  const gaps = moves.slice(1).map((entry, index) => entry.at - (moves[index]?.at ?? 0));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(85);

  const span = (moves.at(-1)?.at ?? 0) - (moves[0]?.at ?? 0);
  expect((moves.length - 1) / (span / 1000)).toBeLessThanOrEqual(11);

  const last = moves.at(-1)!;
  expect(Math.abs(last.pointer!.x * 1280 - 490)).toBeLessThanOrEqual(16);
  expect(Math.abs(last.pointer!.y * 720 - 300)).toBeLessThanOrEqual(16);
});

test("sends a null pointer when the cursor leaves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPresenter(page, "/demo/2/");

  const sent: (Point | null)[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST" || !request.url().includes("/__current-slide")) {
      return;
    }
    const body = JSON.parse(request.postData() ?? "{}") as { pointer?: Point | null };
    sent.push(body.pointer ?? null);
  });

  await page.mouse.move(400, 300);
  await page.mouse.move(1, 1);

  await expect(dot(page)).toBeHidden();
  await expect.poll(() => sent.at(-1)).toBeNull();
});
