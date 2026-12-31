import { describe, expect, test } from "vitest";

import {
  createGgDetector,
  ignoresKey,
  isModified,
  keyIntent,
  pageAfter,
  preservesToggleActivation,
} from "../../app/lib/keymap.ts";

describe("keyboard map", () => {
  test("maps the navigation keys", () => {
    for (const key of ["ArrowRight", " ", "PageDown", "j", "l"]) {
      expect(keyIntent(key)).toBe("next");
    }
    for (const key of ["ArrowLeft", "PageUp", "h", "k"]) {
      expect(keyIntent(key)).toBe("previous");
    }
  });

  test("maps the presentation keys", () => {
    expect(keyIntent("f")).toBe("fullscreen");
    expect(keyIntent("o")).toBe("light-table");
    expect(keyIntent("t")).toBe("telop");
    expect(keyIntent("v")).toBe("speech");
    expect(keyIntent("?")).toBe("help");
    expect(keyIntent("G")).toBe("last");
    expect(keyIntent("g")).toBe("pending-g");
    expect(keyIntent("x")).toBe("none");
  });

  test("clamps the page inside the deck", () => {
    expect(pageAfter(1, 7, "next")).toBe(2);
    expect(pageAfter(7, 7, "next")).toBe(7);
    expect(pageAfter(1, 7, "previous")).toBe(1);
    expect(pageAfter(4, 7, "first")).toBe(1);
    expect(pageAfter(4, 7, "last")).toBe(7);
  });

  test("recognises gg only inside the window", () => {
    const detector = createGgDetector();

    expect(detector.press(0)).toBe(false);
    expect(detector.press(400)).toBe(true);
    expect(detector.press(1000)).toBe(false);
    expect(detector.press(1200)).toBe(true);
  });

  test("resets gg after another key", () => {
    const detector = createGgDetector();

    detector.press(0);
    detector.reset();

    expect(detector.press(100)).toBe(false);
  });

  test("ignores keys with a modifier", () => {
    expect(isModified({ ctrlKey: true, metaKey: false, altKey: false })).toBe(true);
    expect(isModified({ ctrlKey: false, metaKey: false, altKey: false })).toBe(false);
  });

  test("ignores keys while typing or on a copy button", () => {
    const base = {
      tagName: "BODY",
      isContentEditable: false,
      insideEditable: false,
      isButton: false,
      isVerticalToggle: false,
      isActionButton: false,
    };

    expect(ignoresKey(base)).toBe(false);
    expect(ignoresKey({ ...base, tagName: "INPUT" })).toBe(true);
    expect(ignoresKey({ ...base, isContentEditable: true })).toBe(true);
    expect(ignoresKey({ ...base, isButton: true })).toBe(true);
  });

  test("leaves Space and Enter to chrome buttons", () => {
    const toggle = {
      tagName: "BUTTON",
      isContentEditable: false,
      insideEditable: false,
      isButton: false,
      isVerticalToggle: true,
      isActionButton: false,
    };

    expect(preservesToggleActivation(toggle, " ")).toBe(true);
    expect(preservesToggleActivation(toggle, "Enter")).toBe(true);
    expect(preservesToggleActivation(toggle, "ArrowRight")).toBe(false);
    expect(preservesToggleActivation({ ...toggle, isVerticalToggle: false }, " ")).toBe(false);

    const action = { ...toggle, isVerticalToggle: false, isActionButton: true };
    expect(preservesToggleActivation(action, " ")).toBe(true);
    expect(preservesToggleActivation(action, "Enter")).toBe(true);
    expect(preservesToggleActivation(action, "ArrowRight")).toBe(false);
  });
});
