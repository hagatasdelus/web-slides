import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import {
  contrastRatio,
  parseColor,
  relativeLuminance,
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
      ).toEqual([
        "--accent",
        "--bg",
        "--code-bg",
        "--fg",
        "--line",
        "--muted",
        "--progress",
        "--strong",
      ]);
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

    test(`keeps the progress bar readable in the ${theme} theme`, () => {
      const colors = themes[theme];

      expect(parseColor(colors["--progress"] ?? "")).not.toEqual(
        parseColor(colors["--accent"] ?? ""),
      );
      expect(
        contrastRatio(colors["--progress"] ?? "", colors["--bg"] ?? ""),
      ).toBeGreaterThanOrEqual(3);
      for (const background of ["#ffffff", "#f0f0f0", "#eaeaea", "#222222"]) {
        expect(contrastRatio(colors["--progress"] ?? "", background)).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
