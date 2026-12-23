import type { Pointer } from "../lib/slide-state.ts";
import {
  containsPoint,
  followPointer,
  normalizePoint,
  type Point,
  type Rect,
} from "../lib/pointer.ts";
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
  follow(pointer: Pointer | null): void;
};

export function createDot(host: HTMLElement): Dot {
  const dot = document.createElement("div");
  dot.className = "pointer-dot";
  dot.hidden = true;
  host.append(dot);

  let target: Point | undefined;
  let current: Point | undefined;
  let frame = 0;
  let lastFrame = 0;
  let width = 0;
  let height = 0;
  let borderLeft = 0;
  let borderTop = 0;

  const measure = () => {
    const rect = host.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    borderLeft = host.clientLeft;
    borderTop = host.clientTop;
  };

  const place = (point: Point) => {
    const x = point.x * width - borderLeft;
    const y = point.y * height - borderTop;
    dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  };

  const stop = () => {
    if (frame !== 0) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const hide = () => {
    stop();
    target = undefined;
    current = undefined;
    dot.hidden = true;
  };

  const step = (now: number) => {
    frame = 0;
    if (current === undefined || target === undefined) {
      return;
    }

    current = followPointer(current, target, now - lastFrame);
    lastFrame = now;
    place(current);

    if (current.x !== target.x || current.y !== target.y) {
      frame = window.requestAnimationFrame(step);
    }
  };

  const schedule = () => {
    if (frame !== 0) {
      return;
    }

    lastFrame = performance.now();
    frame = window.requestAnimationFrame(step);
  };

  const show = (pointer: Pointer | null) => {
    if (pointer === null) {
      hide();
      return;
    }

    stop();
    measure();
    current = pointer;
    target = pointer;
    place(current);
    dot.hidden = false;
  };

  const follow = (pointer: Pointer | null) => {
    if (pointer === null) {
      hide();
      return;
    }

    if (dot.hidden || current === undefined) {
      show(pointer);
      return;
    }

    target = pointer;
    if (current.x === pointer.x && current.y === pointer.y) {
      stop();
      place(current);
      return;
    }

    schedule();
  };

  const resize =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          for (const entry of entries) {
            if (entry.target !== host) {
              continue;
            }
            const size = entry.borderBoxSize[0];
            width = size === undefined ? entry.contentRect.width : size.inlineSize;
            height = size === undefined ? entry.contentRect.height : size.blockSize;
            if (current !== undefined) {
              place(current);
            }
          }
        });
  resize?.observe(host);

  return { show, follow };
}
