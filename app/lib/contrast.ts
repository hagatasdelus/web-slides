import { namedColorHex } from "./css-colors.ts";

export type Rgb = { r: number; g: number; b: number };

export type ThemeName = "dark" | "light";

export type SlideSurface = "dark" | "light" | "ink-black" | "ink-white";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const HEX_ALPHA = /^#([0-9a-f]{8})$/i;

export const THEME_BACKDROP: Record<ThemeName, Rgb> = {
  dark: { r: 0x10, g: 0x10, b: 0x14 },
  light: { r: 0xfa, g: 0xfa, b: 0xfa },
};

export const DARK_SURFACE_INK = {
  fg: { r: 0xd0, g: 0xd0, b: 0xd3 },
  muted: { r: 0xa1, g: 0xa1, b: 0xaa },
};

export const LIGHT_SURFACE_INK = {
  fg: { r: 0x3c, g: 0x3c, b: 0x3f },
  muted: { r: 0x52, g: 0x52, b: 0x5b },
};

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const WCAG_AA = 4.5;

export function parseColor(value: string): Rgb | undefined {
  const trimmed = value.trim();
  const match = HEX.exec(trimmed);

  if (match === null) {
    return undefined;
  }

  const digits = match[1] ?? "";
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;

  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

export function relativeLuminance(color: Rgb): number {
  const channel = (value: number) => {
    const ratio = value / 255;

    return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

const rgbContrastRatio = (first: Rgb, second: Rgb): number => {
  const light = relativeLuminance(first);
  const dark = relativeLuminance(second);
  const [high, low] = light >= dark ? [light, dark] : [dark, light];

  return (high + 0.05) / (low + 0.05);
};

export function contrastRatio(foreground: string, background: string): number {
  const front = parseColor(foreground);
  const back = parseColor(background);

  if (front === undefined || back === undefined) {
    throw new Error(`unsupported color: ${foreground} / ${background}`);
  }

  return rgbContrastRatio(front, back);
}

const blendOver = (foreground: Rgb, backdrop: Rgb, alpha: number): Rgb => ({
  r: Math.round(foreground.r * alpha + backdrop.r * (1 - alpha)),
  g: Math.round(foreground.g * alpha + backdrop.g * (1 - alpha)),
  b: Math.round(foreground.b * alpha + backdrop.b * (1 - alpha)),
});

const resolveSlideColor = (value: string, backdrop: Rgb): Rgb | undefined => {
  const trimmed = value.trim();
  const named = namedColorHex(trimmed);
  if (named !== undefined) {
    return parseColor(named);
  }

  const solid = parseColor(trimmed);
  if (solid !== undefined) {
    return solid;
  }

  const withAlpha = HEX_ALPHA.exec(trimmed);
  if (withAlpha === null) {
    return undefined;
  }

  const digits = withAlpha[1] ?? "";
  const alpha = Number.parseInt(digits.slice(6, 8), 16) / 255;

  return blendOver(
    {
      r: Number.parseInt(digits.slice(0, 2), 16),
      g: Number.parseInt(digits.slice(2, 4), 16),
      b: Number.parseInt(digits.slice(4, 6), 16),
    },
    backdrop,
    alpha,
  );
};

export function slideSurfaceFor(background: string, theme: ThemeName): SlideSurface | undefined {
  const resolved = resolveSlideColor(background, THEME_BACKDROP[theme]);
  if (resolved === undefined) {
    return undefined;
  }

  if (
    rgbContrastRatio(DARK_SURFACE_INK.fg, resolved) >= WCAG_AA &&
    rgbContrastRatio(DARK_SURFACE_INK.muted, resolved) >= WCAG_AA
  ) {
    return "dark";
  }

  if (
    rgbContrastRatio(LIGHT_SURFACE_INK.fg, resolved) >= WCAG_AA &&
    rgbContrastRatio(LIGHT_SURFACE_INK.muted, resolved) >= WCAG_AA
  ) {
    return "light";
  }

  return rgbContrastRatio(WHITE, resolved) >= rgbContrastRatio(BLACK, resolved)
    ? "ink-white"
    : "ink-black";
}

export function themeColors(css: string, selector: string): Record<string, string> {
  const block = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, "i").exec(css);
  const colors: Record<string, string> = {};

  if (block === null) {
    return colors;
  }

  for (const match of (block[1] ?? "").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const [, name, value] = match;

    if (name !== undefined && value !== undefined) {
      colors[name] = value.trim();
    }
  }

  return colors;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
