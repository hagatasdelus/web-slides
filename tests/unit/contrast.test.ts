import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import {
  contrastRatio,
  parseColor,
  relativeLuminance,
  slideSurfaceFor,
  themeColors,
} from "../../app/lib/contrast.ts";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");
const themes = {
  dark: themeColors(css, ":root"),
  light: themeColors(css, 'html[data-theme="light"]'),
};

describe("contrast", () => {
  test("computes the wcag ratio of black and white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });

  test("expands short hex colors", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor("rgb(0 0 0)")).toBeUndefined();
  });

  test("uses the relative luminance of the sRGB channels", () => {
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
  });

  test("rejects a color it cannot read", () => {
    expect(() => contrastRatio("var(--fg)", "#000000")).toThrow();
  });
});

describe("theme palette", () => {
  test("defines every color token for both themes", () => {
    for (const theme of ["dark", "light"] as const) {
      expect(
        Object.entries(themes[theme])
          .filter(([, value]) => parseColor(value) !== undefined)
          .map(([name]) => name)
          .sort(),
      ).toEqual(["--accent", "--bg", "--code-bg", "--fg", "--line", "--muted", "--strong"]);
    }
  });

  for (const theme of ["dark", "light"] as const) {
    test(`keeps the body text readable in the ${theme} theme`, () => {
      const colors = themes[theme];

      expect(contrastRatio(colors["--fg"] ?? "", colors["--bg"] ?? "")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors["--muted"] ?? "", colors["--bg"] ?? "")).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(colors["--fg"] ?? "", colors["--code-bg"] ?? "")).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    test(`keeps the accent readable in the ${theme} theme`, () => {
      const colors = themes[theme];

      expect(contrastRatio(colors["--accent"] ?? "", colors["--bg"] ?? "")).toBeGreaterThanOrEqual(
        3,
      );
      expect(contrastRatio(colors["--strong"] ?? "", colors["--bg"] ?? "")).toBeGreaterThanOrEqual(
        3,
      );
    });
  }
});

describe("slideSurfaceFor", () => {
  test("classifies dark and light custom slide backgrounds", () => {
    expect(slideSurfaceFor("#1b1030", "dark")).toBe("dark");
    expect(slideSurfaceFor("#222222", "light")).toBe("dark");
    expect(slideSurfaceFor("#FFFFFF", "dark")).toBe("light");
    expect(slideSurfaceFor("#F0F0F0", "dark")).toBe("light");
    expect(slideSurfaceFor("#EAEAEA", "dark")).toBe("light");
  });

  test("resolves CSS named colors and 8-digit hex with alpha", () => {
    expect(slideSurfaceFor("white", "dark")).toBe("light");
    expect(slideSurfaceFor("navy", "light")).toBe("dark");
    expect(slideSurfaceFor("#ffffffcc", "dark")).toBe("light");
    expect(slideSurfaceFor("#000000cc", "light")).toBe("dark");
  });

  test("falls back to high-contrast ink on mid-tone backgrounds", () => {
    expect(slideSurfaceFor("#808080", "dark")).toBe("ink-dark");
    expect(slideSurfaceFor("#555555", "dark")).toBe("ink-light");
    expect(slideSurfaceFor("orange", "dark")).toBe("ink-dark");
  });
});
