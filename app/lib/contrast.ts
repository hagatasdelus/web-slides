export type Rgb = { r: number; g: number; b: number };

export type ThemeName = "dark" | "light";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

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

export function contrastRatio(foreground: string, background: string): number {
  const front = parseColor(foreground);
  const back = parseColor(background);

  if (front === undefined || back === undefined) {
    throw new Error(`unsupported color: ${foreground} / ${background}`);
  }

  const light = relativeLuminance(front);
  const dark = relativeLuminance(back);
  const [high, low] = light >= dark ? [light, dark] : [dark, light];

  return (high + 0.05) / (low + 0.05);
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
