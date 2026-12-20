import { describe, expect, test } from "vitest";

import { createThrottle } from "../../app/lib/throttle.ts";

describe("send throttle", () => {
  test("lets the first value through", () => {
    const throttle = createThrottle<number>(100);

    expect(throttle.offer(1, 0)).toBe(1);
    expect(throttle.hasPending()).toBe(false);
  });

  test("holds values that come too early and sends only the newest", () => {
    const throttle = createThrottle<number>(100);

    throttle.offer(1, 0);
    expect(throttle.offer(2, 40)).toBeUndefined();
    expect(throttle.offer(3, 60)).toBeUndefined();
    expect(throttle.hasPending()).toBe(true);
    expect(throttle.take(100)).toBe(3);
    expect(throttle.hasPending()).toBe(false);
  });

  test("measures the interval from the last send", () => {
    const throttle = createThrottle<number>(100);

    throttle.offer(1, 0);
    throttle.offer(2, 50);
    expect(throttle.take(100)).toBe(2);
    expect(throttle.offer(3, 150)).toBeUndefined();
    expect(throttle.take(200)).toBe(3);
    expect(throttle.offer(4, 300)).toBe(4);
  });

  test("reports how long is left of the interval", () => {
    const throttle = createThrottle<number>(100);

    throttle.offer(1, 0);
    expect(throttle.remaining(0)).toBe(100);
    expect(throttle.remaining(40)).toBe(60);
    expect(throttle.remaining(100)).toBe(0);
    expect(throttle.remaining(250)).toBe(0);
  });

  test("has nothing to take without a pending value", () => {
    const throttle = createThrottle<number>(100);

    expect(throttle.take(0)).toBeUndefined();
  });
});

describe("a payload that is itself undefined", () => {
  test("is still held as a pending value", () => {
    const throttle = createThrottle<number | undefined>(100);

    throttle.offer(1, 0);
    expect(throttle.offer(undefined, 40)).toBeUndefined();
    expect(throttle.hasPending()).toBe(true);
  });
});
