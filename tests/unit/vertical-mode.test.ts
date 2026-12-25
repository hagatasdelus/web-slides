import { describe, expect, test } from "vitest";

import { verticalMode } from "../../app/lib/vertical.ts";

describe("verticalMode", () => {
  test("keeps a desktop window in horizontal slides even when it is portrait", () => {
    expect(verticalMode({ smartphone: false, portrait: true, horizontal: false })).toBe(false);
  });

  test("stacks slides on a portrait smartphone by default", () => {
    expect(verticalMode({ smartphone: true, portrait: true, horizontal: false })).toBe(true);
  });

  test("uses horizontal slides after the toggle chooses horizontal", () => {
    expect(verticalMode({ smartphone: true, portrait: true, horizontal: true })).toBe(false);
  });

  test("keeps a landscape smartphone in horizontal slides", () => {
    expect(verticalMode({ smartphone: true, portrait: false, horizontal: false })).toBe(false);
  });
});
