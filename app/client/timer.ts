import {
  clearStartedAt,
  elapsedSince,
  formatElapsed,
  readStartedAt,
  rescueStorage,
  writeStartedAt,
} from "../lib/timer.ts";

const TICK_MS = 500;

export type Timer = {
  onPageChange(page: number): void;
  reset(): void;
  stop(): void;
};

export function mountTimer(deck: string, elements: HTMLElement[]): Timer {
  const storage = rescueStorage(() => window.localStorage);
  let interval: number | undefined;
  let mounted = false;
  let memoryStartedAt: number | undefined;

  const startedAtOf = (): number | undefined => readStartedAt(storage, deck) ?? memoryStartedAt;

  const render = () => {
    const startedAt = startedAtOf();
    const text =
      startedAt === undefined
        ? formatElapsed(0)
        : formatElapsed(elapsedSince(startedAt, Date.now()));

    for (const element of elements) {
      element.textContent = text;
    }
  };

  const tick = () => {
    if (interval !== undefined) {
      return;
    }

    render();
    interval = window.setInterval(render, TICK_MS);
  };

  return {
    onPageChange(page) {
      const mounting = !mounted;
      mounted = true;

      if (page <= 1 && !mounting) {
        clearStartedAt(storage, deck);
        memoryStartedAt = undefined;
      }

      if (page > 1 && startedAtOf() === undefined) {
        memoryStartedAt = Date.now();
        writeStartedAt(storage, deck, memoryStartedAt);
      }

      if (startedAtOf() === undefined) {
        render();
        return;
      }

      tick();
    },
    reset() {
      clearStartedAt(storage, deck);
      memoryStartedAt = undefined;
      render();
    },
    stop() {
      window.clearInterval(interval);
    },
  };
}
