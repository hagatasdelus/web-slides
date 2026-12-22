import { afterEach, describe, expect, test, vi } from "vitest";

import { createTelop } from "../../app/client/telop.ts";

const stubScript = (script: Record<string, string>) => {
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => script }));
};

type FakeEntry = {
  target: object;
  contentRect: { width: number; height: number };
  borderBoxSize: { inlineSize: number; blockSize: number }[];
};

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  targets: object[] = [];

  constructor(readonly callback: (entries: FakeEntry[]) => void) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: object) {
    this.targets.push(target);
  }

  unobserve(target: object) {
    this.targets = this.targets.filter((item) => item !== target);
  }

  disconnect() {}

  static report(bandWidth: number, lineWidth: number) {
    for (const observer of FakeResizeObserver.instances) {
      const entries = observer.targets.map((target) => {
        const width = target === bandRef ? bandWidth : lineWidth;
        return {
          target,
          contentRect: { width, height: 0 },
          borderBoxSize: [{ inlineSize: width, blockSize: 0 }],
        };
      });
      observer.callback(entries);
    }
  }
}

let bandRef: object;

const createHarness = async (script: Record<string, string>) => {
  stubScript(script);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  const started: { duration: number; cancelled: boolean }[] = [];
  const reads = { count: 0 };

  const line = {
    textContent: "",
    animate(_frames: unknown, options: { duration: number }) {
      const animation = { duration: options.duration, cancelled: false };
      started.push(animation);
      return {
        cancel() {
          animation.cancelled = true;
        },
      };
    },
    get scrollWidth() {
      reads.count += 1;
      return 200;
    },
  };
  const band = {
    hidden: true,
    querySelector: () => line,
    get clientWidth() {
      reads.count += 1;
      return 800;
    },
  };
  bandRef = band;

  const telop = await createTelop("demo", band as unknown as HTMLElement, true);
  if (telop === undefined) {
    throw new Error("expected a telop");
  }
  telop.update({ page: 1 });
  FakeResizeObserver.report(800, 300);

  return { telop, band, line, started, reads };
};

const seconds = (ms: number | undefined) => ((ms ?? 0) / 1000).toFixed(3);

afterEach(() => {
  vi.unstubAllGlobals();
  FakeResizeObserver.instances = [];
});

describe("telop animation", () => {
  test("starts from the new line width without reading layout", async () => {
    const { telop, started, reads } = await createHarness({ "1": "first", "2": "second" });

    telop.update({ page: 2 });
    expect(started).toHaveLength(1);
    FakeResizeObserver.report(800, 350);

    expect(started).toHaveLength(2);
    expect(started[0]?.cancelled).toBe(true);
    expect(seconds(started[1]?.duration)).toBe("6.389");
    expect(reads.count).toBe(0);
  });

  test("restarts even when the next line has the same width", async () => {
    const { telop, started } = await createHarness({ "1": "first", "2": "other" });

    telop.update({ page: 2 });
    FakeResizeObserver.report(800, 300);

    expect(started).toHaveLength(2);
  });

  test("ignores an update that changes nothing", async () => {
    const { telop, started } = await createHarness({ "1": "first" });

    telop.update({ page: 1, rate: 1 });
    FakeResizeObserver.report(800, 300);

    expect(started).toHaveLength(1);
  });

  test("restarts once when the page and the rate change together", async () => {
    const { telop, started } = await createHarness({ "1": "first", "2": "second" });

    telop.update({ rate: 2 });
    FakeResizeObserver.report(800, 300);
    telop.update({ page: 2, rate: 1 });
    FakeResizeObserver.report(800, 300);

    expect(started.map((item) => seconds(item.duration))).toEqual(["6.111", "3.056", "6.111"]);
  });

  test("recalculates the duration when the band is resized", async () => {
    const { started } = await createHarness({ "1": "first" });

    FakeResizeObserver.report(1000, 300);

    expect(seconds(started[1]?.duration)).toBe("7.222");
  });

  test("stops the ticker while a page has no script", async () => {
    const { telop, band, started } = await createHarness({ "1": "first" });

    telop.update({ page: 2 });
    FakeResizeObserver.report(0, 0);

    expect(band.hidden).toBe(true);
    expect(started).toHaveLength(1);
    expect(started[0]?.cancelled).toBe(true);
  });

  test("restarts after the band is temporarily hidden", async () => {
    const { started } = await createHarness({ "1": "first" });

    FakeResizeObserver.report(0, 0);
    expect(started[0]?.cancelled).toBe(true);

    FakeResizeObserver.report(800, 300);
    expect(started).toHaveLength(2);
    expect(seconds(started[1]?.duration)).toBe("6.111");
  });
});
