import type { CurrentSlide, SlideState } from "./slide-state.ts";

let current: CurrentSlide | undefined;
let lastStamp = 0;

const stamp = (): string => {
  const now = Date.now();
  lastStamp = now > lastStamp ? now : lastStamp + 1;

  return new Date(lastStamp).toISOString();
};

export const readCurrentSlide = (): CurrentSlide | undefined => current;

export function writeCurrentSlide(next: CurrentSlide): void {
  current = { ...next, updatedAt: stamp() };
}

export function clearCurrentSlide(): void {
  current = undefined;
}

export const currentSlideState = (): SlideState =>
  current ?? { deck: null, page: null, selection: "", pointer: null, updatedAt: null };
