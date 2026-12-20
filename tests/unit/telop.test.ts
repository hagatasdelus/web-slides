import { describe, expect, test } from "vitest";

import {
  parseTelopScript,
  TELOP_SPEED_PX_PER_S,
  telopDurationSeconds,
  telopSpeed,
} from "../../app/lib/telop.ts";

describe("telop script", () => {
  test("keeps page keys with string values", () => {
    expect(parseTelopScript({ "1": "one", "2": "two" })).toEqual({ "1": "one", "2": "two" });
  });

  test("drops keys that are not page numbers", () => {
    expect(parseTelopScript({ "0": "zero", "01": "padded", a: "letter", "3": "three" })).toEqual({
      "3": "three",
    });
  });

  test("drops values that are not strings", () => {
    expect(parseTelopScript({ "1": 1, "2": null, "3": "three" })).toEqual({ "3": "three" });
  });

  test("rejects a script that is not an object", () => {
    expect(parseTelopScript(null)).toBeUndefined();
    expect(parseTelopScript(["1"])).toBeUndefined();
    expect(parseTelopScript("text")).toBeUndefined();
  });
});

describe("telop speed", () => {
  test("defaults to the constant speed", () => {
    expect(telopSpeed(1)).toBe(TELOP_SPEED_PX_PER_S);
  });

  test("scales with the reading rate", () => {
    expect(telopSpeed(1.5)).toBeCloseTo(TELOP_SPEED_PX_PER_S * 1.5, 5);
  });

  test("takes the band and line width over the speed", () => {
    expect(telopDurationSeconds(1800, 180)).toBeCloseTo(10, 5);
  });

  test("has no duration without a distance or a speed", () => {
    expect(telopDurationSeconds(0, 180)).toBe(0);
    expect(telopDurationSeconds(1800, 0)).toBe(0);
  });
});
