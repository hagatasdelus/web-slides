import { describe, expect, test } from "vitest";

import {
  NOTES_CONTROLS,
  isNotesControlDisabled,
  parseNotesAction,
} from "../../app/lib/notes-controls.ts";

describe("notes controls model", () => {
  test("orders broadcast toggles before paging controls with next as primary", () => {
    expect(NOTES_CONTROLS.map(({ action, group }) => [action, group])).toEqual([
      ["telop", "broadcast"],
      ["speech", "broadcast"],
      ["previous", "navigation"],
      ["next", "navigation"],
    ]);
    expect(NOTES_CONTROLS.find(({ action }) => action === "next")?.emphasis).toBe("primary");
  });

  test("parses only known control actions", () => {
    expect(parseNotesAction("telop")).toBe("telop");
    expect(parseNotesAction("speech")).toBe("speech");
    expect(parseNotesAction("previous")).toBe("previous");
    expect(parseNotesAction("next")).toBe("next");
    expect(parseNotesAction("first")).toBeNull();
    expect(parseNotesAction("")).toBeNull();
    expect(parseNotesAction(null)).toBeNull();
  });

  test("computes disabled state at deck boundaries", () => {
    expect(isNotesControlDisabled("previous", 1, 8)).toBe(true);
    expect(isNotesControlDisabled("next", 1, 8)).toBe(false);
    expect(isNotesControlDisabled("previous", 4, 8)).toBe(false);
    expect(isNotesControlDisabled("next", 4, 8)).toBe(false);
    expect(isNotesControlDisabled("previous", 8, 8)).toBe(false);
    expect(isNotesControlDisabled("next", 8, 8)).toBe(true);
    expect(isNotesControlDisabled("previous", 1, 1)).toBe(true);
    expect(isNotesControlDisabled("next", 1, 1)).toBe(true);
    expect(isNotesControlDisabled("telop", 1, 1)).toBe(false);
    expect(isNotesControlDisabled("speech", 8, 8)).toBe(false);
  });
});
