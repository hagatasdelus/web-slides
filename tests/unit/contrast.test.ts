import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import {
  DARK_SURFACE_INK,
  LIGHT_SURFACE_INK,
  THEME_BACKDROP,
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

  test("ignores inherited object property names", () => {
    expect(slideSurfaceFor("constructor", "dark")).toBeUndefined();
    expect(slideSurfaceFor("__proto__", "dark")).toBeUndefined();
  });

  test("falls back to high-contrast ink on mid-tone backgrounds", () => {
    expect(slideSurfaceFor("#808080", "dark")).toBe("ink-black");
    expect(slideSurfaceFor("#555555", "dark")).toBe("ink-white");
    expect(slideSurfaceFor("orange", "dark")).toBe("ink-black");
  });
});

describe("surface palette contract", () => {
  const surfaceHud = (surface: string) =>
    themeColors(css, `.stage:has(.slide.active[data-surface="${surface}"]) .hud`);

  test("matches the theme backdrops", () => {
    expect(parseColor(themes.dark["--bg"] ?? "")).toEqual(THEME_BACKDROP.dark);
    expect(parseColor(themes.light["--bg"] ?? "")).toEqual(THEME_BACKDROP.light);
  });

  test("matches the surface ink rules", () => {
    const light = surfaceHud("light");
    expect(parseColor(light["--hud-fg"] ?? "")).toEqual(LIGHT_SURFACE_INK.fg);
    expect(parseColor(light["--hud-muted"] ?? "")).toEqual(LIGHT_SURFACE_INK.muted);

    const dark = surfaceHud("dark");
    expect(parseColor(dark["--hud-fg"] ?? "")).toEqual(DARK_SURFACE_INK.fg);
    expect(parseColor(dark["--hud-muted"] ?? "")).toEqual(DARK_SURFACE_INK.muted);

    const black = surfaceHud("ink-black");
    expect(parseColor(black["--hud-fg"] ?? "")).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseColor(black["--hud-muted"] ?? "")).toEqual({ r: 0, g: 0, b: 0 });

    const white = surfaceHud("ink-white");
    expect(parseColor(white["--hud-fg"] ?? "")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor(white["--hud-muted"] ?? "")).toEqual({ r: 255, g: 255, b: 255 });
  });
});
