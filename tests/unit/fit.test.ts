import { describe, expect, test } from "vitest";

import { fitScale } from "../../app/lib/fit.ts";

describe("fitting a slide body into the available height", () => {
  test("leaves content that already fits alone", () => {
    expect(fitScale({ available: 300, content: 200 })).toBe(1);
  });

  test("shrinks overflowing content with a little room to spare", () => {
    const fit = fitScale({ available: 300, content: 400 });

    expect(fit).toBeGreaterThan(0.7);
    expect(fit).toBeLessThan(0.75);
    expect(400 * fit).toBeLessThan(300);
  });

  test("does not shrink content that only overflows within a pixel", () => {
    expect(fitScale({ available: 300, content: 301 })).toBe(1);
    expect(fitScale({ available: 300, content: 302 })).toBeLessThan(1);
  });

  test("grows back when the available height increases", () => {
    expect(fitScale({ available: 300, content: 200, current: 0.5 })).toBe(0.75);
    expect(fitScale({ available: 400, content: 200, current: 0.5 })).toBe(1);
  });

  test("keeps the current scale while the slack is too small to matter", () => {
    expect(fitScale({ available: 300, content: 298, current: 0.5 })).toBe(0.5);
  });

  test("does not shrink text below the readable floor", () => {
    expect(fitScale({ available: 10, content: 1000 })).toBe(0.4);
  });

  test("ignores missing measurements", () => {
    expect(fitScale({ available: 0, content: 400 })).toBe(1);
    expect(fitScale({ available: 300, content: 0 })).toBe(1);
  });
});
