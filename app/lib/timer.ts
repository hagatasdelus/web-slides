export const TIMER_PREFIX = "slides:timer:";

export const timerKey = (deck: string): string => `${TIMER_PREFIX}${deck}`;

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");

  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export type TimerStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function readStartedAt(storage: TimerStorage, deck: string): number | undefined {
  const raw = storage.getItem(timerKey(deck));
  if (raw === null) {
    return undefined;
  }

  const parsed: unknown = safeParse(raw);
  const startedAt =
    typeof parsed === "object" && parsed !== null
      ? (parsed as { startedAt?: unknown }).startedAt
      : undefined;

  return typeof startedAt === "number" && Number.isFinite(startedAt) ? startedAt : undefined;
}

export function writeStartedAt(storage: TimerStorage, deck: string, startedAt: number): void {
  storage.setItem(timerKey(deck), JSON.stringify({ startedAt }));
}

export function clearStartedAt(storage: TimerStorage, deck: string): void {
  storage.removeItem(timerKey(deck));
}

export const elapsedSince = (startedAt: number, now: number): number =>
  Math.max(0, now - startedAt);

const noStorage: TimerStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export function rescueStorage(open: () => TimerStorage): TimerStorage {
  let storage: TimerStorage;

  try {
    storage = open();
  } catch {
    return noStorage;
  }

  return {
    getItem(key) {
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        storage.setItem(key, value);
      } catch {
        return;
      }
    },
    removeItem(key) {
      try {
        storage.removeItem(key);
      } catch {
        return;
      }
    },
  };
}

const safeParse = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};
