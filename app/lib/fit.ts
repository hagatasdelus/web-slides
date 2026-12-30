const SHRINK_SAFETY = 0.995;
const MIN_FIT = 0.4;
const TOLERANCE_PX = 1;

export function fitScale({
  available,
  content,
  current = 1,
}: {
  available: number;
  content: number;
  current?: number;
}): number {
  if (!(available > 0) || !(content > 0)) {
    return 1;
  }

  const overflow = content - available;
  if (overflow > TOLERANCE_PX) {
    const next = current * (available / content) * SHRINK_SAFETY;
    return Math.min(1, Math.max(MIN_FIT, next));
  }

  const slack = available - content;
  if (current < 1 && slack > Math.max(2, available * 0.01)) {
    return Math.min(1, Math.max(MIN_FIT, current * (available / content)));
  }

  return current;
}
