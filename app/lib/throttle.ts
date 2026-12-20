export type Throttle<T> = {
  offer(value: T, now: number): T | undefined;
  take(now: number): T | undefined;
  remaining(now: number): number;
  hasPending(): boolean;
};

export function createThrottle<T>(intervalMs: number): Throttle<T> {
  let lastAt = Number.NEGATIVE_INFINITY;
  let pending: { value: T } | undefined;

  return {
    offer(value, now) {
      if (now - lastAt >= intervalMs) {
        lastAt = now;
        pending = undefined;
        return value;
      }

      pending = { value };
      return undefined;
    },
    take(now) {
      if (pending === undefined) {
        return undefined;
      }

      const { value } = pending;
      lastAt = now;
      pending = undefined;
      return value;
    },
    remaining(now) {
      return now - lastAt < intervalMs ? intervalMs - (now - lastAt) : 0;
    },
    hasPending: () => pending !== undefined,
  };
}
