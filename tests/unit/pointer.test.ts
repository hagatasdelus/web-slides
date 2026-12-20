import { describe, expect, test } from "vitest";

import { containsPoint, normalizePoint, swipeIntent, tapIntent } from "../../app/lib/pointer.ts";

const rect = { left: 100, top: 50, width: 1000, height: 500 };

describe("pointer coordinates", () => {
  test("normalises a point inside the canvas", () => {
    expect(normalizePoint(rect, 600, 300)).toEqual({ x: 0.5, y: 0.5 });
  });

  test("clamps a point outside the canvas", () => {
    expect(normalizePoint(rect, 50, 1000)).toEqual({ x: 0, y: 1 });
  });

  test("tells whether a point is inside", () => {
    expect(containsPoint(rect, 100, 50)).toBe(true);
    expect(containsPoint(rect, 99, 50)).toBe(false);
  });

  test("returns the origin for a canvas without size", () => {
    expect(normalizePoint({ left: 0, top: 0, width: 0, height: 0 }, 10, 10)).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe("touch gestures", () => {
  test("accepts a horizontal swipe", () => {
    expect(swipeIntent(700, 200, 300, 220)).toEqual({ kind: "next" });
    expect(swipeIntent(300, 200, 700, 220)).toEqual({ kind: "previous" });
  });

  test("rejects a short or vertical swipe", () => {
    expect(swipeIntent(400, 200, 430, 200).kind).toBe("none");
    expect(swipeIntent(400, 100, 410, 400).kind).toBe("none");
  });

  test("splits the canvas in halves for taps", () => {
    expect(tapIntent(0.75, 1)).toEqual({ kind: "next" });
    expect(tapIntent(0.25, 1)).toEqual({ kind: "previous" });
  });
});
