import type { DeckEntry } from "../lib/decks.ts";
import { PageCounter } from "./page-counter.tsx";

export type PresentationHudProps = {
  entry: DeckEntry;
  page: number;
};

export function PresentationHud({ entry, page }: PresentationHudProps) {
  return (
    <div class="hud">
      <PageCounter page={page} total={entry.slides.length} />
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

export function MobileActions({ telop }: { telop: boolean }) {
  return (
    <div class="mobile-actions" data-mobile-actions role="group" aria-label="発表操作">
      {telop ? (
        <button type="button" data-action="telop" aria-pressed="true">
          Telop
        </button>
      ) : null}
      <button type="button" data-action="speech" aria-pressed="false">
        Speech
      </button>
    </div>
  );
}
