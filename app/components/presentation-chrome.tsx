import type { DeckEntry } from "../lib/decks.ts";

export type PresentationHudProps = {
  entry: DeckEntry;
  page: number;
};

export function PresentationHud({ entry, page }: PresentationHudProps) {
  return (
    <div class="hud">
      <span class="hud-counter" data-counter>
        {page} / {entry.slides.length}
      </span>
      <time class="hud-timer" data-timer>
        00:00
      </time>
    </div>
  );
}

export type PresentationProgressProps = {
  entry: DeckEntry;
  page: number;
};

export function PresentationProgress({ entry, page }: PresentationProgressProps) {
  const ratio = page / entry.slides.length;

  return (
    <div
      class="progress"
      data-progress
      aria-hidden="true"
      style={`transform: scaleX(${ratio.toFixed(4)})`}
    />
  );
}
