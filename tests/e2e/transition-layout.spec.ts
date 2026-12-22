import { expect, test } from "./fixtures.ts";

type LayoutEvent = { kind: "read" | "write"; inObserver: boolean; observerId: number };

const installLayoutProbe = (page: import("playwright").Page) =>
  page.addInitScript(() => {
    const store = window as unknown as {
      __layoutReads?: string[];
      __layoutEvents?: { kind: "read" | "write"; inObserver: boolean; observerId: number }[];
      __roDepth?: number;
      __roId?: number;
      __roSeq?: number;
    };
    store.__layoutReads = [];
    store.__layoutEvents = [];
    store.__roDepth = 0;
    store.__roId = 0;
    store.__roSeq = 0;

    const recordRead = (label: string) => {
      store.__layoutReads?.push(label);
      store.__layoutEvents?.push({
        kind: "read",
        inObserver: (store.__roDepth ?? 0) > 0,
        observerId: store.__roId ?? 0,
      });
    };

    const NativeResizeObserver = window.ResizeObserver;
    if (NativeResizeObserver !== undefined) {
      window.ResizeObserver = class extends NativeResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          super((entries, observer) => {
            store.__roSeq = (store.__roSeq ?? 0) + 1;
            const observerId = store.__roSeq;
            const previousId = store.__roId ?? 0;
            store.__roId = observerId;
            store.__roDepth = (store.__roDepth ?? 0) + 1;
            try {
              callback(entries, observer);
            } finally {
              store.__roDepth = (store.__roDepth ?? 1) - 1;
              store.__roId = previousId;
            }
          });
        }
      };
    }

    const setProperty = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (
      this: CSSStyleDeclaration,
      property: string,
      value: string | null,
      priority?: string,
    ) {
      if ((store.__roDepth ?? 0) > 0) {
        store.__layoutEvents?.push({
          kind: "write",
          inObserver: true,
          observerId: store.__roId ?? 0,
        });
      }
      return setProperty.call(this, property, value, priority);
    };

    const describe = (value: unknown): string => {
      if (value instanceof Element) {
        const className =
          typeof value.className === "string" && value.className !== ""
            ? `.${value.className.split(/\s+/).join(".")}`
            : "";
        return `${value.tagName.toLowerCase()}${className}`;
      }
      return typeof value;
    };
    const wrapGetter = (proto: object, prop: string) => {
      const descriptor = Object.getOwnPropertyDescriptor(proto, prop);
      if (descriptor === undefined || typeof descriptor.get !== "function") {
        return;
      }
      Object.defineProperty(proto, prop, {
        ...descriptor,
        get() {
          recordRead(
            `${prop}(${describe(this)}) ${new Error().stack?.split("\n")[2]?.trim() ?? ""}`,
          );
          return descriptor.get!.call(this);
        },
      });
    };
    for (const [proto, prop] of [
      [Element.prototype, "clientWidth"],
      [Element.prototype, "clientHeight"],
      [Element.prototype, "scrollWidth"],
      [Element.prototype, "scrollHeight"],
      [HTMLElement.prototype, "offsetWidth"],
      [HTMLElement.prototype, "offsetHeight"],
      [HTMLElement.prototype, "offsetLeft"],
      [HTMLElement.prototype, "offsetTop"],
    ] as const) {
      wrapGetter(proto, prop);
    }
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      recordRead(
        `getBoundingClientRect(${describe(this)}) ${new Error().stack?.split("\n")[2]?.trim() ?? ""}`,
      );
      return rect.call(this);
    };
  });

const readLayoutEvents = (page: import("playwright").Page) =>
  page.evaluate(
    () => (window as unknown as { __layoutEvents?: LayoutEvent[] }).__layoutEvents?.slice() ?? [],
  );

const clearLayoutProbe = (page: import("playwright").Page) =>
  page.evaluate(() => {
    const store = window as unknown as { __layoutReads?: string[]; __layoutEvents?: unknown[] };
    store.__layoutReads?.splice(0);
    store.__layoutEvents?.splice(0);
  });

const expectNoForcedLayout = async (page: import("playwright").Page) => {
  const events = await readLayoutEvents(page);
  expect(events.filter((event) => event.kind === "read" && !event.inObserver)).toEqual([]);

  const byObserver = new Map<number, LayoutEvent[]>();
  for (const event of events) {
    if (!event.inObserver || event.observerId === 0) {
      continue;
    }
    const list = byObserver.get(event.observerId) ?? [];
    list.push(event);
    byObserver.set(event.observerId, list);
  }
  for (const list of byObserver.values()) {
    const writeAt = list.findIndex((event) => event.kind === "write");
    if (writeAt === -1) {
      continue;
    }
    expect(list.slice(writeAt + 1).filter((event) => event.kind === "read")).toEqual([]);
  }
};

const waitForPageTransition = async (page: import("playwright").Page) => {
  await page.evaluate(async () => {
    const slide = document.querySelector<HTMLElement>(".slide.active");
    await Promise.all((slide?.getAnimations() ?? []).map((animation) => animation.finished));
  });
  await page.waitForTimeout(50);
};

test("does not force layout while switching pages with the telop visible", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await installLayoutProbe(page);
  await page.goto("/demo/2/");
  await expect(page.locator("[data-telop-line]")).not.toBeEmpty();
  await page.waitForTimeout(400);

  await clearLayoutProbe(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  await waitForPageTransition(page);
  await expectNoForcedLayout(page);

  await clearLayoutProbe(page);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await waitForPageTransition(page);
  await expectNoForcedLayout(page);
});

test("keeps embedded posts fitted without forcing layout when pages change", async ({ page }) => {
  const statusId = "1234567890123456789";
  const figure = `<figure class="embed-x" data-x-post="${statusId}" style="--embed-width: 550px; --embed-height: 617px; --embed-scale: 1"><iframe src="https://platform.x.com/embed/Tweet.html?id=${statusId}&dnt=true&conversation=none" title="X のポスト ${statusId}" loading="lazy" scrolling="no" allowfullscreen referrerpolicy="no-referrer"></iframe></figure>`;
  const inject = (html: string, pageNumber: number) =>
    html.replace(
      new RegExp(
        `(<section[^>]*data-page="${pageNumber}"[^>]*><div class="slide-body"><h2>[^<]*</h2>)`,
      ),
      `$1${figure}`,
    );

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/demo/2/", async (route) => {
    const response = await route.fetch();
    const body = inject(inject(await response.text(), 2), 3);
    await route.fulfill({ response, body });
  });
  await page.route(/^https:\/\/platform\.x\.com\//, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><script>parent.postMessage({"twttr.embed":{"method":"twttr.private.resize","params":[{"width":550,"height":617,"data":{"tweet_id":"${statusId}"}}]}},"*")</script>`,
    }),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await installLayoutProbe(page);

  await page.goto("/demo/2/");
  const activeFigure = page.locator(".slide.active [data-x-post]");
  const scaleOf = (locator: import("playwright").Locator) =>
    locator.evaluate((element) =>
      Number.parseFloat((element as HTMLElement).style.getPropertyValue("--embed-scale")),
    );

  await expect(activeFigure).toHaveAttribute("data-embed-state", "ready", { timeout: 6000 });
  await expect.poll(() => scaleOf(activeFigure)).toBeLessThan(1);
  await page.waitForTimeout(300);
  const pageTwoScale = await scaleOf(activeFigure);

  await clearLayoutProbe(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  await expect.poll(() => scaleOf(activeFigure)).toBeLessThan(1);
  await waitForPageTransition(page);
  await expectNoForcedLayout(page);
  expect(await scaleOf(page.locator('.slide[data-page="2"] [data-x-post]'))).toBeCloseTo(
    pageTwoScale,
    3,
  );

  await clearLayoutProbe(page);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "2");
  await waitForPageTransition(page);
  await expectNoForcedLayout(page);
  expect(await scaleOf(activeFigure)).toBeCloseTo(pageTwoScale, 3);

  await clearLayoutProbe(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect
    .poll(async () => Math.abs((await scaleOf(activeFigure)) - pageTwoScale) > 0.001)
    .toBe(true);
  await expectNoForcedLayout(page);
  expect(errors).toEqual([]);
});

test("reserves space for inline siblings before an embedded post", async ({ page }) => {
  const statusId = "1234567890123456789";
  const figure = `<figure class="embed-x" data-x-post="${statusId}" style="--embed-width: 550px; --embed-height: 617px; --embed-scale: 1"><iframe src="https://platform.x.com/embed/Tweet.html?id=${statusId}&dnt=true&conversation=none" title="X のポスト ${statusId}" loading="lazy" scrolling="no" allowfullscreen referrerpolicy="no-referrer"></iframe></figure>`;
  const inject = (html: string, pageNumber: number, content: string) =>
    html.replace(
      new RegExp(
        `(<section[^>]*data-page="${pageNumber}"[^>]*><div class="slide-body"><h2>[^<]*</h2>)`,
      ),
      `$1<div>${content}${figure}</div>`,
    );

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/demo/2/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const withInline = inject(
      html,
      2,
      '<span style="font-size: 200px; line-height: 1">inline</span>',
    );
    const withoutInline = inject(withInline, 3, "");
    await route.fulfill({ response, body: withoutInline });
  });
  await page.route(/^https:\/\/platform\.x\.com\//, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><script>parent.postMessage({"twttr.embed":{"method":"twttr.private.resize","params":[{"width":550,"height":617,"data":{"tweet_id":"${statusId}"}}]}},"*")</script>`,
    }),
  );
  await page.setViewportSize({ width: 1280, height: 720 });

  const activeFigure = page.locator(".slide.active [data-x-post]");
  const scaleOf = (locator: import("playwright").Locator) =>
    locator.evaluate((element) =>
      Number.parseFloat((element as HTMLElement).style.getPropertyValue("--embed-scale")),
    );

  await page.goto("/demo/2/");
  await expect(activeFigure).toHaveAttribute("data-embed-state", "ready", { timeout: 6000 });
  await expect.poll(() => scaleOf(activeFigure)).toBeLessThan(1);
  const withInline = await scaleOf(activeFigure);

  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  await expect(activeFigure).toHaveAttribute("data-embed-state", "ready", { timeout: 6000 });
  await expect.poll(() => scaleOf(activeFigure)).toBeLessThan(1);
  await waitForPageTransition(page);
  const withoutInline = await scaleOf(activeFigure);

  expect(withInline).toBeLessThan(withoutInline);
  expect(errors).toEqual([]);
});
