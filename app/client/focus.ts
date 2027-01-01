import type { FocusLike } from "../lib/keymap.ts";

export function focusOf(target: EventTarget | null): FocusLike {
  const element = target instanceof HTMLElement ? target : null;

  return {
    tagName: element?.tagName ?? "",
    isContentEditable: element?.isContentEditable ?? false,
    insideEditable:
      element !== null &&
      element.closest(
        '[contenteditable="true" i], [contenteditable=""], [contenteditable="plaintext-only" i]',
      ) !== null,
    isButton: element !== null && element.closest(".code-copy") !== null,
    isVerticalToggle:
      element !== null && element.closest("body > main.stage > .vertical-toggle") !== null,
    isActionButton:
      element !== null &&
      (element.closest("body > main.stage > .mobile-actions button") !== null ||
        element.closest(".notes-footer [data-notes-action]") !== null),
  };
}
