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
      if (entries.length > 0) {
        observer.callback(entries);
      }
    }
  }
}

let bandRef: object;

const createHarness = () => {
  const writes: string[] = [];
  const animationWrites: string[] = [];
  const values = new Map<string, string>();
  const animations = [{ currentTime: 123 }];
  const reads = { band: 0, line: 0, offset: 0 };
  let animation = "";

  const line = {
    textContent: "",
    getAnimations: () => animations,
    get scrollWidth() {
      reads.line += 1;
      return 200;
    },
    get offsetWidth() {
      reads.offset += 1;
      return 0;
    },
    style: {
      get animation() {
        return animation;
      },
      set animation(value: string) {
        animation = value;
        animationWrites.push(value);
      },
      setProperty(name: string, value: string) {
        writes.push(name);
        values.set(name, value);
      },
      getPropertyValue(name: string) {
        return values.get(name) ?? "";
      },
    },
  };
  const band = {
    hidden: true,
    querySelector: () => line,
    get clientWidth() {
      reads.band += 1;
      return 800;
    },
  };
  bandRef = band;

  return { band, line, animations, reads, writes, animationWrites, values };
};

afterEach(() => {
  vi.unstubAllGlobals();
  FakeResizeObserver.instances = [];
});

describe("telop animation", () => {
  test("does not read layout when the page changes", async () => {
    stubScript({ "1": "first line", "2": "second line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, line, reads, writes, values } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);
    reads.band = 0;
    reads.line = 0;
    reads.offset = 0;
    writes.length = 0;

    telop.show(2);
    FakeResizeObserver.report(800, 350);

    expect(reads).toEqual({ band: 0, line: 0, offset: 0 });
    expect(writes.length).toBeGreaterThan(0);
    expect(line.textContent).toBe("second line");
    expect(values.get("--telop-distance")).toBe("-1150px");
    expect(values.get("--telop-duration")).toBe("6.389s");
  });

  test("restarts the ticker without forcing a reflow", async () => {
    stubScript({ "1": "first line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, animations, reads, animationWrites } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);

    expect(reads.offset).toBe(0);
    expect(animations[0]?.currentTime).toBe(0);
    expect(animationWrites).toEqual([]);
  });

  test("ignores a rate update that does not change the speed", async () => {
    stubScript({ "1": "first line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, reads, writes } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);
    reads.band = 0;
    reads.line = 0;
    reads.offset = 0;
    writes.length = 0;

    telop.setRate(1);

    expect(reads).toEqual({ band: 0, line: 0, offset: 0 });
    expect(writes).toEqual([]);
  });

  test("recalculates the duration when the band is resized", async () => {
    stubScript({ "1": "first line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, values, animations } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);
    animations[0]!.currentTime = 500;
    FakeResizeObserver.report(1000, 300);

    expect(values.get("--telop-distance")).toBe("-1300px");
    expect(values.get("--telop-duration")).toBe("7.222s");
    expect(animations[0]?.currentTime).toBe(0);
  });

  test("stops the ticker while a page has no script", async () => {
    stubScript({ "1": "first line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, line, animations, writes } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);
    animations[0]!.currentTime = 500;
    writes.length = 0;

    telop.show(2);

    expect(band.hidden).toBe(true);
    expect(line.textContent).toBe("");
    expect(writes).toEqual([]);
    expect(animations[0]?.currentTime).toBe(500);

    FakeResizeObserver.report(0, 0);
    expect(animations[0]?.currentTime).toBe(500);
  });

  test("changes the speed and restarts when the rate changes", async () => {
    stubScript({ "1": "first line" });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { band, animations, values } = createHarness();

    const telop = await createTelop("demo", band as unknown as HTMLElement, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.show(1);
    FakeResizeObserver.report(800, 300);
    animations[0]!.currentTime = 400;

    telop.setRate(2);

    expect(values.get("--telop-duration")).toBe("3.056s");
    expect(animations[0]?.currentTime).toBe(0);
  });
});
