import { verticalMode } from "../lib/vertical.ts";

const SMARTPHONE_QUERY = "(pointer: coarse) and (hover: none)";
const PORTRAIT_QUERY = "(orientation: portrait)";

export function followOrientation(onTurn?: (upright: boolean) => void): void {
  const smartphone = window.matchMedia(SMARTPHONE_QUERY);
  const portrait = window.matchMedia(PORTRAIT_QUERY);

  const apply = () => {
    const vertical = verticalMode({
      smartphone: smartphone.matches,
      portrait: portrait.matches,
    });
    document.documentElement.dataset.vertical = String(vertical);
    onTurn?.(vertical);
  };

  smartphone.addEventListener("change", apply);
  portrait.addEventListener("change", apply);
  apply();
}

export function isUpright(): boolean {
  return document.documentElement.dataset.vertical === "true";
}
