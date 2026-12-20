import { describe, expect, test } from "vitest";

import { parseSlideState } from "../../app/lib/slide-state.ts";

const state = (updatedAt: string) => ({
  deck: "demo",
  page: 1,
  selection: "",
  pointer: null,
  updatedAt,
});

describe("reading a shared slide state", () => {
  test("accepts an iso timestamp", () => {
    expect(parseSlideState(state("2026-01-01T00:00:02.000Z"))?.page).toBe(1);
  });

  test("rejects a timestamp that cannot be ordered", () => {
    expect(parseSlideState(state("zzz"))).toBeUndefined();
    expect(parseSlideState(state("2026-01-01"))).toBeUndefined();
  });

  test("accepts a state without a timestamp", () => {
    expect(
      parseSlideState({ ...state("2026-01-01T00:00:02.000Z"), updatedAt: null }),
    ).toBeDefined();
  });
});
