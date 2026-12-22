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

type Geometry = {
  slide: HTMLElement;
  body: HTMLElement;
  before: Element[];
  bodyWidth: number;
  slideHeight: number;
  rowGap: number;
  heights: Map<Element, number>;
  inline: Set<Element>;
  observer?: ResizeObserver;
};

function startEmbeds(root: ParentNode): () => void {
  const figures = [...root.querySelectorAll<HTMLElement>("[data-x-post]")];
  if (figures.length === 0) {
    return () => {};
  }

  const reported = new Map<HTMLElement, EmbedSize>();
  const shown = new Set<HTMLElement>();
  const waiting = new Map<HTMLElement, Waiting>();
  const observers: ResizeObserver[] = [];
  const geometries = new Map<HTMLElement, Geometry>();
  const scheduled = new Set<HTMLElement>();
  let active = true;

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

  const scheduleApply = (figure: HTMLElement) => {
    if (scheduled.has(figure)) {
      return;
    }
    scheduled.add(figure);
    queueMicrotask(() => {
      scheduled.delete(figure);
      if (active) {
        apply(figure);
      }
    });
  };

  const roomOf = (figure: HTMLElement): EmbedSize | undefined => {
    const geometry = geometries.get(figure);
    if (geometry === undefined) {
      return measureRoom(figure);
    }
    if (geometry.observer === undefined) {
      return measureRoom(figure);
    }
    if (geometry.bodyWidth <= 0 || geometry.slideHeight <= 0) {
      return undefined;
    }
    if (document.documentElement.dataset.vertical === "true") {
      return { width: geometry.bodyWidth, height: Number.POSITIVE_INFINITY };
    }

    const gaps = geometry.before.length * geometry.rowGap;
    let used = 0;
    for (const child of geometry.before) {
      used += geometry.heights.get(child) ?? 0;
    }

    return {
      width: geometry.bodyWidth,
      height: geometry.slideHeight - used - gaps,
    };
  };

  const apply = (figure: HTMLElement) => {
    const available = roomOf(figure);
    if (available === undefined) {
      return;
    }
    const size = shown.has(figure)
      ? (reported.get(figure) ?? EMBED_DEFAULT_SIZE)
      : EMBED_DEFAULT_SIZE;
    const scaled = fitEmbed({ natural: size, available });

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

  const observeGeometry = (figure: HTMLElement): Geometry | undefined => {
    const slide = figure.closest<HTMLElement>(".slide");
    const body = figure.parentElement;
    if (slide === null || body === null) {
      return undefined;
    }

    const before = [...body.children].filter(
      (child) => (child.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    );
    const inline = new Set(
      before.filter(
        (child) => child instanceof HTMLElement && getComputedStyle(child).display === "inline",
      ),
    );
    const geometry: Geometry = {
      slide,
      body,
      before,
      bodyWidth: 0,
      slideHeight: 0,
      rowGap: 0,
      heights: new Map(),
      inline,
    };

    if (typeof ResizeObserver === "undefined") {
      return geometry;
    }

    const observer = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        if (entry.target === body) {
          const width = entry.contentRect.width;
          if (width !== geometry.bodyWidth) {
            geometry.bodyWidth = width;
            changed = true;
          }
          continue;
        }
        if (entry.target === slide) {
          const height = entry.contentRect.height;
          if (height !== geometry.slideHeight) {
            geometry.slideHeight = height;
            changed = true;
          }
          continue;
        }

        if (geometry.inline.has(entry.target)) {
          continue;
        }
        const height = blockSize(entry);
        if (geometry.heights.get(entry.target) !== height) {
          geometry.heights.set(entry.target, height);
          changed = true;
        }
      }
      if (geometry.bodyWidth > 0 && geometry.slideHeight > 0) {
        for (const child of geometry.inline) {
          const height = child instanceof HTMLElement ? child.offsetHeight : 0;
          if (geometry.heights.get(child) !== height) {
            geometry.heights.set(child, height);
            changed = true;
          }
        }
      }
      if (changed && geometry.bodyWidth > 0 && geometry.slideHeight > 0) {
        const rowGap = Number.parseFloat(getComputedStyle(body).rowGap);
        geometry.rowGap = Number.isFinite(rowGap) ? rowGap : 0;
        scheduleApply(figure);
      }
    });

    observer.observe(slide);
    observer.observe(body);
    for (const child of before) {
      observer.observe(child);
    }
    geometry.observer = observer;
    observers.push(observer);
    return geometry;
  };

  for (const figure of figures) {
    const geometry = observeGeometry(figure);
    if (geometry !== undefined) {
      geometries.set(figure, geometry);
    }
    apply(figure);
    figure.dataset.embedState = "loading";
    pending(figure).giveUp = setTimeout(() => show(figure), GIVE_UP_MS);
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
    active = false;
    scheduled.clear();
    window.removeEventListener("message", listen);
    for (const observer of observers) {
      observer.disconnect();
    }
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

function blockSize(entry: ResizeObserverEntry): number {
  const size = entry.borderBoxSize?.[0];
  return size?.blockSize ?? entry.contentRect.height;
}

function measureRoom(figure: HTMLElement): EmbedSize {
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
