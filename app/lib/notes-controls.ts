import type { KeyIntent } from "./keymap.ts";

export type NotesControlAction = Extract<KeyIntent, "telop" | "speech" | "previous" | "next">;

export type NotesControlGroup = "broadcast" | "navigation";

export type NotesControlSpec = {
  action: NotesControlAction;
  group: NotesControlGroup;
  ariaLabel: string;
  emphasis?: "primary";
};

export const NOTES_CONTROLS: readonly NotesControlSpec[] = [
  {
    action: "telop",
    group: "broadcast",
    ariaLabel: "テロップの表示切替",
  },
  {
    action: "speech",
    group: "broadcast",
    ariaLabel: "読み上げの開始と停止",
  },
  {
    action: "previous",
    group: "navigation",
    ariaLabel: "前のページ",
  },
  {
    action: "next",
    group: "navigation",
    ariaLabel: "次のページ",
    emphasis: "primary",
  },
];

export function parseNotesAction(value: string | null): NotesControlAction | null {
  switch (value) {
    case "telop":
    case "speech":
    case "previous":
    case "next":
      return value;
    default:
      return null;
  }
}

export function isNotesControlDisabled(
  action: NotesControlAction,
  page: number,
  total: number,
): boolean {
  if (action === "previous") {
    return page <= 1;
  }
  if (action === "next") {
    return page >= total;
  }
  return false;
}
