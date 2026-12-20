import type { Pointer } from "../lib/slide-state.ts";
import { containsPoint, normalizePoint, type Rect } from "../lib/pointer.ts";
import { createThrottle } from "../lib/throttle.ts";

export const POINTER_SEND_INTERVAL_MS = 100;

export type PointerSurface = {
  element: HTMLElement;
  onMove(pointer: Pointer): void;
  onSend(pointer: Pointer | null): void;
  onLeave(): void;
};

export function mountPointer({ element, onMove, onSend, onLeave }: PointerSurface): () => void {
  const throttle = createThrottle<Pointer>(POINTER_SEND_INTERVAL_MS);
  let latest: Pointer | undefined;
  let frame = 0;
  let timer: number | undefined;

  const sendPending = () => {
    timer = undefined;
    const next = throttle.take(performance.now());
    if (next !== undefined) {
      onSend(next);
    }
  };

  const send = (pointer: Pointer) => {
    const immediate = throttle.offer(pointer, performance.now());
    if (immediate !== undefined) {
      onSend(immediate);
      return;
    }
    timer ??= window.setTimeout(sendPending, throttle.remaining(performance.now()));
  };

  const draw = () => {
    frame = 0;
    if (latest !== undefined) {
      onMove(latest);
    }
  };

  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") {
      return;
    }

    const rect: Rect = element.getBoundingClientRect();
    if (!containsPoint(rect, event.clientX, event.clientY)) {
      return;
    }

    latest = normalizePoint(rect, event.clientX, event.clientY);
    frame ||= window.requestAnimationFrame(draw);
    send(latest);
  };

  const flush = () => {
    window.clearTimeout(timer);
    timer = undefined;
    if (latest === undefined) {
      return;
    }

    const now = performance.now();
    throttle.offer(latest, now);
    throttle.take(now);
    onSend(latest);
  };

  const leave = () => {
    window.clearTimeout(timer);
    timer = undefined;
    window.cancelAnimationFrame(frame);
    frame = 0;
    latest = undefined;
    throttle.take(performance.now());
    onLeave();
    onSend(null);
  };

  element.addEventListener("pointermove", move);
  element.addEventListener("pointerleave", leave);
  element.addEventListener("pointercancel", leave);
  element.addEventListener("pointerup", flush);

  return () => {
    window.clearTimeout(timer);
    window.cancelAnimationFrame(frame);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerleave", leave);
    element.removeEventListener("pointercancel", leave);
    element.removeEventListener("pointerup", flush);
  };
}

export type Dot = {
  show(pointer: Pointer | null): void;
};

export function createDot(host: HTMLElement): Dot {
  const dot = document.createElement("div");
  dot.className = "pointer-dot";
  dot.hidden = true;
  host.append(dot);

  return {
    show(pointer) {
      if (pointer === null) {
        dot.hidden = true;
        return;
      }

      dot.hidden = false;
      dot.style.left = `${pointer.x * 100}%`;
      dot.style.top = `${pointer.y * 100}%`;
    },
  };
}
