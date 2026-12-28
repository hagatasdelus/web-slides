import { parseTelopScript, telopDurationSeconds, telopSpeed } from "../lib/telop.ts";

export type Telop = {
  toggle(): void;
  isVisible(): boolean;
  update(next: { page?: number; rate?: number }): void;
  text(): string;
};

export async function createTelop(
  deck: string,
  element: HTMLElement,
  enabled: boolean,
): Promise<Telop | undefined> {
  const script = await loadScript(deck);
  const line = element.querySelector<HTMLElement>("[data-telop-line]");
  if (script === undefined || line === null) {
    return undefined;
  }

  let visible = enabled;
  let page = 1;
  let rate = 1;
  let bandWidth = 0;
  let lineWidth = 0;
  // Set when the ticker must start over once the line has been measured.
  let pending = false;
  let running: { distance: number; duration: number } | undefined;
  let animation: Animation | undefined;

  const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  const stopTicker = () => {
    animation?.cancel();
    animation = undefined;
    running = undefined;
  };

  // The end point is relative (cqi and %), so CSS resolves the distance.
  // The measured widths are only needed to keep the speed constant.
  const startTicker = () => {
    if (element.hidden || bandWidth <= 0 || lineWidth <= 0) {
      stopTicker();
      return;
    }

    const distance = bandWidth + lineWidth;
    const duration = telopDurationSeconds(distance, telopSpeed(rate)) * 1000;
    if (!pending && running?.distance === distance && running.duration === duration) {
      return;
    }

    stopTicker();
    pending = false;
    running = { distance, duration };
    if (reducedMotion?.matches) {
      return;
    }
    animation = line.animate?.([{ translate: "0 0" }, { translate: "calc(-100cqi - 100%) 0" }], {
      duration,
      easing: "linear",
      fill: "both",
    });
  };

  const observer =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          let measuredLine = false;
          for (const entry of entries) {
            if (entry.target === element) {
              bandWidth = inlineSize(entry);
            } else if (entry.target === line) {
              lineWidth = inlineSize(entry);
              measuredLine = true;
            }
          }
          if (measuredLine) {
            pending = false;
          }
          if (!pending) {
            startTicker();
          }
        });
  observer?.observe(element);
  observer?.observe(line);

  const restart = () => {
    stopTicker();
    pending = true;
    if (observer === undefined) {
      bandWidth = element.clientWidth;
      lineWidth = line.scrollWidth;
      startTicker();
      return;
    }
    // Observing again reports the line even when its width did not change,
    // after layout and before paint.
    observer.unobserve(line);
    observer.observe(line);
  };

  reducedMotion?.addEventListener("change", () => {
    if (!element.hidden) {
      restart();
    }
  });

  const render = (force: boolean) => {
    const text = script[String(page)] ?? "";
    const hidden = !visible || text === "";
    const textChanged = line.textContent !== text;
    const visibilityChanged = element.hidden !== hidden;

    if (textChanged) {
      line.textContent = text;
    }
    if (visibilityChanged) {
      element.hidden = hidden;
    }
    if (hidden) {
      stopTicker();
    } else if (force || textChanged || visibilityChanged) {
      restart();
    }
  };

  return {
    toggle() {
      if (!enabled) {
        return;
      }
      visible = !visible;
      render(false);
    },
    isVisible() {
      return visible;
    },
    update(next) {
      const pageChanged = next.page !== undefined && next.page !== page;
      const rateChanged = next.rate !== undefined && next.rate !== rate;
      page = next.page ?? page;
      rate = next.rate ?? rate;
      render(pageChanged || rateChanged);
    },
    text() {
      return script[String(page)] ?? "";
    },
  };
}

function inlineSize(entry: ResizeObserverEntry): number {
  const size = entry.borderBoxSize?.[0];
  return size?.inlineSize ?? entry.contentRect.width;
}

async function loadScript(deck: string): Promise<Record<string, string> | undefined> {
  try {
    const response = await fetch(`/telop/${deck}.json`, {
      headers: { accept: "application/json" },
    });
    if (!response.ok) {
      return undefined;
    }

    return parseTelopScript(await response.json());
  } catch {
    return undefined;
  }
}
