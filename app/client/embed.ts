import {
  EMBED_DEFAULT_SIZE,
  EMBED_ORIGINS,
  fitEmbed,
  readEmbedSize,
  takeEarlyReports,
  type EmbedSize,
} from "../lib/x-post.ts";

const QUIET_MS = 500;
const GIVE_UP_MS = 5000;

let stop: (() => void) | undefined;

export function mountEmbeds(root: ParentNode = document): void {
  unmountEmbeds();
  stop = startEmbeds(root);
}

export function unmountEmbeds(): void {
  stop?.();
  stop = undefined;
}

if (import.meta.hot !== undefined) {
  import.meta.hot.dispose(unmountEmbeds);
}

type Waiting = { quiet?: ReturnType<typeof setTimeout>; giveUp?: ReturnType<typeof setTimeout> };

function startEmbeds(root: ParentNode): () => void {
  const figures = [...root.querySelectorAll<HTMLElement>("[data-x-post]")];
  if (figures.length === 0) {
    return () => {};
  }

  const reported = new Map<HTMLElement, EmbedSize>();
  const shown = new Set<HTMLElement>();
  const waiting = new Map<HTMLElement, Waiting>();
  const observers: ResizeObserver[] = [];
  const frames = new Map<HTMLElement, number>();

  const pending = (figure: HTMLElement): Waiting => {
    let state = waiting.get(figure);
    if (state === undefined) {
      state = {};
      waiting.set(figure, state);
    }
    return state;
  };

  const clearTimers = (figure: HTMLElement) => {
    const state = waiting.get(figure);
    if (state === undefined) {
      return;
    }
    clearTimeout(state.quiet);
    clearTimeout(state.giveUp);
  };

  const waitForQuiet = (figure: HTMLElement) => {
    const state = pending(figure);
    clearTimeout(state.quiet);
    state.quiet = setTimeout(() => show(figure), QUIET_MS);
  };

  const apply = (figure: HTMLElement) => {
    const size = shown.has(figure)
      ? (reported.get(figure) ?? EMBED_DEFAULT_SIZE)
      : EMBED_DEFAULT_SIZE;
    const scaled = fitEmbed({ natural: size, available: room(figure) });

    setStyle(figure, "--embed-width", `${size.width}px`);
    setStyle(figure, "--embed-height", `${size.height}px`);
    setStyle(figure, "--embed-scale", String(scaled.scale));
  };

  const show = (figure: HTMLElement) => {
    if (shown.has(figure)) {
      return;
    }

    shown.add(figure);
    clearTimers(figure);
    figure.dataset.embedState = "ready";
    apply(figure);
  };

  const grow = (figure: HTMLElement, report: EmbedSize) => {
    const known = reported.get(figure);
    if (known !== undefined && known.width >= report.width && known.height >= report.height) {
      return;
    }

    const size =
      known === undefined
        ? report
        : {
            width: Math.max(known.width, report.width),
            height: Math.max(known.height, report.height),
          };

    reported.set(figure, size);
    apply(figure);
    waitForQuiet(figure);
  };

  for (const figure of figures) {
    apply(figure);
    figure.dataset.embedState = "loading";
    pending(figure).giveUp = setTimeout(() => show(figure), GIVE_UP_MS);

    const body = figure.closest(".slide-body");
    if (body !== null && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        if (frames.has(figure)) {
          return;
        }
        const frame = requestAnimationFrame(() => {
          frames.delete(figure);
          apply(figure);
        });
        frames.set(figure, frame);
      });
      observer.observe(body);
      observers.push(observer);
    }
  }

  const accept = (origin: string, data: unknown) => {
    if (!EMBED_ORIGINS.includes(origin)) {
      return;
    }

    const report = readEmbedSize(data);
    if (report === undefined) {
      return;
    }

    for (const figure of figures) {
      if (figure.dataset.xPost === report.statusId) {
        grow(figure, { width: report.width, height: report.height });
      }
    }
  };

  const listen = (event: MessageEvent) => accept(event.origin, event.data);

  for (const message of takeEarlyReports(globalThis)) {
    accept(message.origin, message.data);
  }

  window.addEventListener("message", listen);

  return () => {
    window.removeEventListener("message", listen);
    for (const observer of observers) {
      observer.disconnect();
    }
    for (const frame of frames.values()) {
      cancelAnimationFrame(frame);
    }
    frames.clear();
    for (const figure of figures) {
      clearTimers(figure);
    }
  };
}

function setStyle(figure: HTMLElement, property: string, value: string): void {
  if (figure.style.getPropertyValue(property) !== value) {
    figure.style.setProperty(property, value);
  }
}

function room(figure: HTMLElement): EmbedSize {
  const slide = figure.closest<HTMLElement>(".slide");
  const body = figure.parentElement;
  if (slide === null || body === null) {
    return { width: 0, height: 0 };
  }

  const padding = getComputedStyle(slide);
  const spacing = getComputedStyle(body);
  const before = [...body.children].filter(
    (child) => (child.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  );
  const used = before.reduce((total, child) => total + (child as HTMLElement).offsetHeight, 0);
  const rowGap = Number.parseFloat(spacing.rowGap);
  const gaps = before.length * (Number.isFinite(rowGap) ? rowGap : 0);

  if (document.documentElement.dataset.vertical === "true") {
    return { width: body.clientWidth, height: Number.POSITIVE_INFINITY };
  }

  return {
    width: body.clientWidth,
    height:
      slide.clientHeight -
      Number.parseFloat(padding.paddingTop) -
      Number.parseFloat(padding.paddingBottom) -
      used -
      gaps,
  };
}
