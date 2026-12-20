import { expect, test } from "./fixtures.ts";

type Send = { at: number; pointer: { x: number; y: number } | null };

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

test("sends the final position on pointerup instead of waiting for the throttle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await trackSends(page);
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const result = await page.evaluate(async () => {
    const deck = document.querySelector('.deck[data-mode="audience"]');
    if (deck === null) {
      throw new Error("the stage was not laid out");
    }

    const fire = (type: string, x: number, y: number) =>
      deck.dispatchEvent(
        new PointerEvent(type, {
          pointerType: "mouse",
          isPrimary: true,
          clientX: x,
          clientY: y,
          bubbles: true,
          cancelable: true,
        }),
      );
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    fire("pointermove", 400, 300);
    await wait(20);
    fire("pointermove", 700, 500);
    await wait(20);
    const upAt = performance.now();
    fire("pointerup", 700, 500);
    await wait(20);

    return {
      upAt,
      sends: (window as unknown as { __sends: Send[] }).__sends as Send[],
    };
  });

  const moves = result.sends.filter((send) => send.pointer !== null);
  const last = moves.at(-1);
  expect(last).toBeDefined();
  expect(last!.pointer!.x * 1280).toBeCloseTo(700, 0);
  expect(last!.pointer!.y * 720).toBeCloseTo(500, 0);
  expect(last!.at - result.upAt).toBeLessThanOrEqual(60);
});
