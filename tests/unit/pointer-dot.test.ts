import { afterEach, describe, expect, test, vi } from "vitest";

import { createDot } from "../../app/client/pointer.ts";

type FakeEntry = {
  target: object;
  contentRect: { width: number; height: number };
  borderBoxSize?: { inlineSize: number; blockSize: number }[];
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

  static report(entry: Omit<FakeEntry, "target">) {
    for (const observer of FakeResizeObserver.instances) {
      observer.callback(observer.targets.map((target) => ({ target, ...entry })));
    }
  }
}

const createHarness = () => {
  const dot = { className: "", hidden: true, style: { transform: "" } };
  const host = {
    append: () => {},
    getBoundingClientRect: () => ({ width: 200, height: 100 }),
    clientLeft: 1,
    clientTop: 1,
  };
  vi.stubGlobal("document", { createElement: () => dot });
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);

  const pointer = createDot(host as unknown as HTMLElement);
  pointer.show({ x: 0.5, y: 0.5 });

  return { dot };
};

afterEach(() => {
  vi.unstubAllGlobals();
  FakeResizeObserver.instances = [];
});

describe("pointer dot resizing", () => {
  test("moves to the border box size from the resize observer", () => {
    const { dot } = createHarness();

    FakeResizeObserver.report({
      contentRect: { width: 190, height: 90 },
      borderBoxSize: [{ inlineSize: 400, blockSize: 200 }],
    });

    expect(dot.style.transform).toBe("translate(199px, 99px) translate(-50%, -50%)");
  });

  test("falls back to the content rect when the border box size is unavailable", () => {
    const { dot } = createHarness();

    FakeResizeObserver.report({ contentRect: { width: 400, height: 200 } });

    expect(dot.style.transform).toBe("translate(199px, 99px) translate(-50%, -50%)");
  });
});
