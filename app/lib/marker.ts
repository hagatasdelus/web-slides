import { isNamedColor } from "./css-colors.ts";

export type SlideLayout = "default" | "title" | "center" | "left" | "right" | "wide";

export type SlideStyle = {
  bg?: string;
  fg?: string;
  size?: number;
};

export type SlideMarker = {
  layout: SlideLayout;
  style: SlideStyle;
};

export type MarkerResult = { ok: true; marker: SlideMarker } | { ok: false; error: string };

export const SPEAKER_NOTES_DIRECTIVE = "::speaker-notes::";

const DIRECTIVE = /^::(.*)::$/;
const LAYOUT_NAMES = new Set<string>(["title", "center", "left", "right", "wide"]);
const HEX_COLOR = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8})$/;

export const isDirectiveLine = (line: string): boolean => DIRECTIVE.test(line);

export function parseMarkerLines(lines: string[]): MarkerResult {
  let layout: SlideLayout = "default";
  let layoutLine: string | undefined;
  let style: SlideStyle | undefined;

  const onlyOneStyleError = (line: string): MarkerResult => ({
    ok: false,
    error: `only one style marker is allowed per page, found both ${line} and an earlier one`,
  });

  for (const line of lines) {
    const inner = DIRECTIVE.exec(line)?.[1] ?? "";
    const tokens = inner.split(/\s+/).filter(Boolean);
    const lineStyle: SlideStyle = {};
    let hasStyleToken = false;

    for (const token of tokens) {
      if (LAYOUT_NAMES.has(token)) {
        if (layoutLine !== undefined) {
          return { ok: false, error: `${layoutLine} cannot be combined with ${line}` };
        }
        layout = token as SlideLayout;
        layoutLine = line;
        continue;
      }

      if (!hasStyleToken && style !== undefined) {
        return onlyOneStyleError(line);
      }
      hasStyleToken = true;

      const parsed = parseStyleToken(token, line, lineStyle);
      if (!parsed.ok) {
        return parsed;
      }
    }

    if (tokens.length === 0 && style !== undefined) {
      return onlyOneStyleError(line);
    }
    if (hasStyleToken || tokens.length === 0) {
      style = lineStyle;
    }
  }

  return { ok: true, marker: { layout, style: style ?? {} } };
}

function parseStyleToken(
  token: string,
  line: string,
  style: SlideStyle,
): { ok: true } | { ok: false; error: string } {
  const separator = token.indexOf("=");
  if (separator === -1) {
    return { ok: false, error: `unknown marker ${line}` };
  }

  const key = token.slice(0, separator);
  const value = token.slice(separator + 1);

  if (key === "bg" || key === "fg") {
    if (!HEX_COLOR.test(value) && !isNamedColor(value)) {
      return {
        ok: false,
        error: `${key} must be a CSS named color or a #RGB / #RRGGBB / #RRGGBBAA color in ${line}`,
      };
    }
    style[key] = value;
    return { ok: true };
  }

  if (key === "size") {
    const size = Number(value);
    if (!Number.isFinite(size) || size < 0.5 || size > 3) {
      return { ok: false, error: `size must be a number between 0.5 and 3.0 in ${line}` };
    }
    style.size = size;
    return { ok: true };
  }

  return { ok: false, error: `unknown marker attribute "${key}" in ${line}` };
}
