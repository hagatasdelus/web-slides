export type Rect = { left: number; top: number; width: number; height: number };

export type Point = { x: number; y: number };

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const containsPoint = (rect: Rect, clientX: number, clientY: number): boolean =>
  clientX >= rect.left &&
  clientX <= rect.left + rect.width &&
  clientY >= rect.top &&
  clientY <= rect.top + rect.height;

export function normalizePoint(rect: Rect, clientX: number, clientY: number): Point {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: clamp01((clientX - rect.left) / rect.width),
    y: clamp01((clientY - rect.top) / rect.height),
  };
}

const POINTER_FOLLOW_MS = 40;
const POINTER_SNAP_DISTANCE = 0.0005;

export function followPointer(current: Point, target: Point, elapsedMs: number): Point {
  const blend = 1 - Math.exp(-Math.max(0, elapsedMs) / POINTER_FOLLOW_MS);
  const x = current.x + (target.x - current.x) * blend;
  const y = current.y + (target.y - current.y) * blend;
  const remainingX = target.x - x;
  const remainingY = target.y - y;

  if (remainingX * remainingX + remainingY * remainingY <= POINTER_SNAP_DISTANCE ** 2) {
    return target;
  }

  return { x, y };
}

export const SWIPE_THRESHOLD_PX = 50;

export type Swipe = { kind: "next" } | { kind: "previous" } | { kind: "none" };

export function swipeIntent(startX: number, startY: number, endX: number, endY: number): Swipe {
  const dx = endX - startX;
  const dy = endY - startY;

  if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) {
    return { kind: "none" };
  }

  return dx < 0 ? { kind: "next" } : { kind: "previous" };
}

export const tapIntent = (x: number, width: number): Swipe => ({
  kind: x >= width / 2 ? "next" : "previous",
});
