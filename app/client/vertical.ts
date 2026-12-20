const QUERY = "(orientation: portrait)";

export function followOrientation(onTurn?: (upright: boolean) => void): void {
  const media = window.matchMedia(QUERY);
  const apply = () => {
    document.documentElement.dataset.vertical = String(media.matches);
    onTurn?.(media.matches);
  };

  media.addEventListener("change", apply);
  apply();
}

export function isUpright(): boolean {
  return document.documentElement.dataset.vertical === "true";
}
