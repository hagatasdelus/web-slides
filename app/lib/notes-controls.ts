import type { KeyIntent } from "./keymap.ts";

export type NotesControlAction = Extract<KeyIntent, "telop" | "speech" | "previous" | "next">;

export type NotesControlGroup = "broadcast" | "navigation";

export type NotesControlSpec = {
  action: NotesControlAction;
  group: NotesControlGroup;
  label: string;
  ariaLabel: string;
  emphasis?: "primary";
};

export const NOTES_CONTROLS: readonly NotesControlSpec[] = [
  {
    action: "telop",
    group: "broadcast",
    label: "テロップ",
    ariaLabel: "テロップの表示切替",
  },
  {
    action: "speech",
    group: "broadcast",
    label: "読み上げ",
    ariaLabel: "読み上げの開始と停止",
  },
  {
    action: "previous",
    group: "navigation",
    label: "前",
    ariaLabel: "前のページ",
  },
  {
    action: "next",
    group: "navigation",
    label: "次",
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
