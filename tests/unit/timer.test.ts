import { afterEach, describe, expect, test, vi } from "vitest";

import { mountTimer } from "../../app/client/timer.ts";
import {
  clearStartedAt,
  elapsedSince,
  formatElapsed,
  readStartedAt,
  rescueStorage,
  timerKey,
  writeStartedAt,
  type TimerStorage,
} from "../../app/lib/timer.ts";

const memory = (): TimerStorage => {
  const values = new Map<string, string>();

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("timer", () => {
  test("formats minutes and hours", () => {
    expect(formatElapsed(0)).toBe("00:00");
    expect(formatElapsed(65_000)).toBe("01:05");
    expect(formatElapsed(3_725_000)).toBe("1:02:05");
  });

  test("never shows a negative time", () => {
    expect(formatElapsed(-5000)).toBe("00:00");
    expect(elapsedSince(2000, 1000)).toBe(0);
  });

  test("stores the start time per deck", () => {
    const storage = memory();

    writeStartedAt(storage, "demo", 1000);
    expect(storage.getItem(timerKey("demo"))).toBe('{"startedAt":1000}');
    expect(readStartedAt(storage, "demo")).toBe(1000);
    expect(readStartedAt(storage, "other")).toBeUndefined();

    clearStartedAt(storage, "demo");
    expect(readStartedAt(storage, "demo")).toBeUndefined();
  });

  test("ignores a broken value", () => {
    const storage = memory();
    storage.setItem(timerKey("demo"), "not json");

    expect(readStartedAt(storage, "demo")).toBeUndefined();
  });
});

describe("timer storage that the browser refuses", () => {
  test("falls back to no storage when it cannot even be opened", () => {
    const storage = rescueStorage(() => {
      throw new Error("blocked");
    });

    expect(storage.getItem("anything")).toBeNull();
    expect(() => storage.setItem("anything", "1")).not.toThrow();
    expect(() => storage.removeItem("anything")).not.toThrow();
  });

  test("keeps the deck running when an operation throws", () => {
    const storage = rescueStorage(() => ({
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    }));

    expect(storage.getItem("anything")).toBeNull();
    expect(() => storage.setItem("anything", "1")).not.toThrow();
    expect(() => storage.removeItem("anything")).not.toThrow();
  });
});

describe("mountTimer", () => {
  const installWindow = (storage: TimerStorage) => {
    vi.stubGlobal("window", {
      localStorage: storage,
      setInterval: () => 1,
      clearInterval: () => {},
    });
  };

  const fakeElement = () => ({ textContent: "" }) as unknown as HTMLElement;

  test("reset deletes the saved start time and shows 00:00", () => {
    const storage = memory();
    writeStartedAt(storage, "demo", Date.now() - 60 * 60 * 1000);
    installWindow(storage);
    const element = fakeElement();
    const timer = mountTimer("demo", [element]);

    timer.onPageChange(1);
    timer.reset();

    expect(storage.getItem(timerKey("demo"))).toBeNull();
    expect(element.textContent).toBe("00:00");
  });

  test("keeps counting from memory when storage cannot keep the start time", () => {
    const broken: TimerStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    let tickFn: (() => void) | undefined;
    vi.stubGlobal("window", {
      localStorage: broken,
      setInterval: (callback: () => void) => {
        tickFn = callback;
        return 1;
      },
      clearInterval: () => {},
    });
    const element = fakeElement();
    const timer = mountTimer("demo", [element]);
    const now = Date.now();
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);

    try {
      timer.onPageChange(2);
      expect(tickFn).toBeDefined();

      nowSpy.mockReturnValue(now + 65_000);
      tickFn?.();
      expect(element.textContent).toBe("01:05");

      timer.reset();
      expect(element.textContent).toBe("00:00");
    } finally {
      nowSpy.mockRestore();
    }
  });

  test("keeps the saved start time on the first mount at page 1", () => {
    const storage = memory();
    writeStartedAt(storage, "demo", Date.now() - 60 * 60 * 1000);
    installWindow(storage);
    const element = fakeElement();
    const timer = mountTimer("demo", [element]);

    timer.onPageChange(1);

    expect(storage.getItem(timerKey("demo"))).not.toBeNull();
    expect(element.textContent).toMatch(/^1:00:0\d$/);
  });
});
