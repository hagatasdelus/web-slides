import { describe, expect, test } from "vitest";

import {
  containsPoint,
  followPointer,
  normalizePoint,
  swipeIntent,
  tapIntent,
} from "../../app/lib/pointer.ts";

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

describe("following a remote pointer", () => {
  test("moves towards the target without jumping there", () => {
    const next = followPointer({ x: 0, y: 0 }, { x: 1, y: 1 }, 16);

    expect(next.x).toBeGreaterThan(0);
    expect(next.x).toBeLessThan(0.5);
    expect(next.y).toBe(next.x);
  });

  test("snaps to the target once it is close", () => {
    expect(followPointer({ x: 0.9999, y: 0.5 }, { x: 1, y: 0.5 }, 1)).toEqual({ x: 1, y: 0.5 });
  });

  test("settles on the target after enough time", () => {
    expect(followPointer({ x: 0.2, y: 0.4 }, { x: 0.8, y: 0.6 }, 1000)).toEqual({
      x: 0.8,
      y: 0.6,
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
