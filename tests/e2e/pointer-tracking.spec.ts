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

test("moves the audience dot smoothly between remote pointer updates", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const result = await page.evaluate(async () => {
    const deck = document.querySelector<HTMLElement>('.deck[data-mode="audience"]');
    if (deck === null) {
      throw new Error("the stage was not laid out");
    }
    const dot = deck.querySelector<HTMLElement>(".pointer-dot");
    if (dot === null) {
      throw new Error("the dot was not mounted");
    }

    const channel = new BroadcastChannel("slides-state");
    const post = (x: number, y: number, stamp: number) => {
      channel.postMessage({
        deck: "demo",
        page: 2,
        selection: "",
        pointer: { x, y },
        updatedAt: new Date(stamp).toISOString(),
      });
    };
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const centerX = () => {
      const host = deck.getBoundingClientRect();
      const rect = dot.getBoundingClientRect();
      return (rect.left + rect.width / 2 - host.left) / host.width;
    };

    const base = Date.now() + 60_000;
    post(0.1, 0.5, base);
    for (let attempt = 0; attempt < 30 && dot.hidden; attempt += 1) {
      await frame();
    }
    const start = centerX();

    post(0.8, 0.5, base + 1000);
    const samples: number[] = [];
    const until = performance.now() + 600;
    while (performance.now() < until) {
      await frame();
      samples.push(centerX());
    }
    channel.close();
    return { start, samples };
  });

  expect(result.start).toBeCloseTo(0.1, 2);
  expect(result.samples.filter((x) => x > 0.15 && x < 0.79).length).toBeGreaterThanOrEqual(1);
  expect(result.samples.at(-1)).toBeCloseTo(0.8, 2);
  expect(
    result.samples.every((x, index) => index === 0 || x >= (result.samples[index - 1] ?? 0)),
  ).toBe(true);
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
