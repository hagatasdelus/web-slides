import { parseTelopScript, telopDurationSeconds, telopSpeed } from "../lib/telop.ts";

export type Telop = {
  toggle(): void;
  show(page: number): void;
  setRate(rate: number): void;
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
  let lastDistance: number | undefined;
  let lastDuration: string | undefined;

  const observer =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          for (const entry of entries) {
            if (entry.target === element) {
              bandWidth = inlineSize(entry);
            } else if (entry.target === line) {
              lineWidth = inlineSize(entry);
            }
          }
          if (!element.hidden) {
            updateAnimation(false);
          }
        });
  observer?.observe(element);
  observer?.observe(line);

  const setProperty = (name: string, value: string) => {
    if (typeof line.style.getPropertyValue === "function") {
      if (line.style.getPropertyValue(name) === value) {
        return;
      }
    }
    line.style.setProperty(name, value);
  };

  const restartAnimation = () => {
    if (typeof line.getAnimations !== "function") {
      return;
    }
    for (const animation of line.getAnimations()) {
      animation.currentTime = 0;
    }
  };

  const updateAnimation = (restart: boolean) => {
    if (element.hidden) {
      return;
    }
    if (observer === undefined) {
      bandWidth = element.clientWidth;
      lineWidth = line.scrollWidth;
    } else if (bandWidth <= 0 || lineWidth <= 0) {
      return;
    }

    const distance = bandWidth + lineWidth;
    const duration = telopDurationSeconds(distance, telopSpeed(rate));
    const durationText = `${duration.toFixed(3)}s`;
    setProperty("--telop-distance", `${-distance}px`);
    setProperty("--telop-duration", durationText);

    const changed = distance !== lastDistance || durationText !== lastDuration;
    lastDistance = distance;
    lastDuration = durationText;
    if (restart || changed) {
      restartAnimation();
    }
  };

  const render = (restart: boolean) => {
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
    if (!hidden && (textChanged || visibilityChanged || restart)) {
      updateAnimation(true);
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
    show(target) {
      const changed = target !== page;
      page = target;
      render(changed);
    },
    setRate(next) {
      if (rate === next) {
        return;
      }
      rate = next;
      if (!element.hidden) {
        updateAnimation(true);
      }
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
