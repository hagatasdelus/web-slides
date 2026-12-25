import { describe, expect, test } from "vitest";

import { verticalMode } from "../../app/lib/vertical.ts";

describe("verticalMode", () => {
  test("keeps a desktop window in horizontal slides even when it is portrait", () => {
    expect(verticalMode({ smartphone: false, portrait: true })).toBe(false);
  });

  test("stacks slides on a portrait smartphone by default", () => {
    expect(verticalMode({ smartphone: true, portrait: true })).toBe(true);
  });

  test("keeps a landscape smartphone in horizontal slides", () => {
    expect(verticalMode({ smartphone: true, portrait: false })).toBe(false);
  });
});
