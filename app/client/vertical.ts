import { verticalMode } from "../lib/vertical.ts";

const SMARTPHONE_QUERY = "(pointer: coarse) and (hover: none)";
const PORTRAIT_QUERY = "(orientation: portrait)";

export function followVerticalMode(
  toggle: HTMLButtonElement | null,
  onChange?: (vertical: boolean) => void,
  onActivate?: () => void,
): void {
  const smartphone = window.matchMedia(SMARTPHONE_QUERY);
  const portrait = window.matchMedia(PORTRAIT_QUERY);
  let horizontal = false;
  let last: boolean | undefined;

  const apply = () => {
    const vertical = verticalMode({
      smartphone: smartphone.matches,
      portrait: portrait.matches,
      horizontal,
    });
    document.documentElement.dataset.vertical = String(vertical);
    if (toggle !== null) {
      toggle.textContent = vertical ? "Scroll" : "Slide";
      toggle.setAttribute(
        "aria-label",
        vertical ? "Scroll から Slide に切り替える" : "Slide から Scroll に切り替える",
      );
    }
    if (last !== vertical) {
      last = vertical;
      onChange?.(vertical);
    }
  };

  toggle?.addEventListener("click", () => {
    onActivate?.();
    horizontal = !horizontal;
    apply();
  });

  smartphone.addEventListener("change", apply);
  portrait.addEventListener("change", apply);
  apply();
}

export function isUpright(): boolean {
  return document.documentElement.dataset.vertical === "true";
}
