import { beforeEach, describe, expect, test } from "vitest";

import {
  clearCurrentSlide,
  currentSlideState,
  readCurrentSlide,
  writeCurrentSlide,
} from "../../app/lib/presentation-state.ts";

beforeEach(() => {
  clearCurrentSlide();
});

describe("presentation state", () => {
  test("starts empty", () => {
    expect(currentSlideState()).toEqual({
      deck: null,
      page: null,
      selection: "",
      pointer: null,
      updatedAt: null,
    });
    expect(readCurrentSlide()).toBeUndefined();
  });

  test("keeps the last written slide", () => {
    writeCurrentSlide({ deck: "demo", page: 2, selection: "", pointer: null, updatedAt: "" });

    expect(readCurrentSlide()).toMatchObject({ deck: "demo", page: 2 });
  });

  test("stamps the update time even when two writes land in the same millisecond", () => {
    writeCurrentSlide({ deck: "demo", page: 1, selection: "", pointer: null, updatedAt: "" });
    const first = readCurrentSlide()?.updatedAt ?? "";
    writeCurrentSlide({ deck: "demo", page: 2, selection: "", pointer: null, updatedAt: "" });
    const second = readCurrentSlide()?.updatedAt ?? "";

    expect(Date.parse(second)).toBeGreaterThan(Date.parse(first));
  });

  test("clears the stored slide", () => {
    writeCurrentSlide({ deck: "demo", page: 1, selection: "", pointer: null, updatedAt: "" });
    clearCurrentSlide();

    expect(readCurrentSlide()).toBeUndefined();
  });
});
