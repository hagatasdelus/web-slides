export type KeyIntent =
  | "next"
  | "previous"
  | "first"
  | "last"
  | "fullscreen"
  | "light-table"
  | "telop"
  | "speech"
  | "help"
  | "pending-g"
  | "none";

const NEXT_KEYS = new Set(["ArrowRight", " ", "PageDown", "j", "l"]);
const PREVIOUS_KEYS = new Set(["ArrowLeft", "PageUp", "h", "k"]);

export function keyIntent(key: string): KeyIntent {
  if (NEXT_KEYS.has(key)) {
    return "next";
  }
  if (PREVIOUS_KEYS.has(key)) {
    return "previous";
  }

  switch (key) {
    case "g":
      return "pending-g";
    case "G":
      return "last";
    case "f":
      return "fullscreen";
    case "o":
      return "light-table";
    case "t":
      return "telop";
    case "v":
      return "speech";
    case "?":
      return "help";
    default:
      return "none";
  }
}

export const pageAfter = (current: number, total: number, intent: KeyIntent): number => {
  switch (intent) {
    case "next":
      return Math.min(current + 1, total);
    case "previous":
      return Math.max(current - 1, 1);
    case "first":
      return 1;
    case "last":
      return total;
    default:
      return current;
  }
};

export const GG_INTERVAL = 500;

export function createGgDetector() {
  let last: number | undefined;

  return {
    press(at: number): boolean {
      const matched = last !== undefined && at - last <= GG_INTERVAL;
      last = matched ? undefined : at;
      return matched;
    },
    reset(): void {
      last = undefined;
    },
  };
}

export const MODIFIER_KEYS = new Set(["Control", "Meta", "Alt", "Shift"]);

export const isModified = (event: {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): boolean => event.ctrlKey || event.metaKey || event.altKey;

export type FocusLike = {
  tagName: string;
  isContentEditable: boolean;
  insideEditable: boolean;
  isButton: boolean;
  isVerticalToggle: boolean;
  isActionButton: boolean;
};

export const preservesToggleActivation = (focus: FocusLike, key: string): boolean =>
  (focus.isVerticalToggle || focus.isActionButton) && (key === " " || key === "Enter");

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export const ignoresKey = (focus: FocusLike): boolean =>
  EDITABLE_TAGS.has(focus.tagName) ||
  focus.isContentEditable ||
  focus.insideEditable ||
  focus.isButton;
