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

  const play = () => {
    const distance = element.clientWidth + line.scrollWidth;
    const duration = telopDurationSeconds(distance, telopSpeed(rate));
    line.style.setProperty("--telop-distance", `${-distance}px`);
    line.style.setProperty("--telop-duration", `${duration.toFixed(3)}s`);
    line.style.animation = "none";
    void line.offsetWidth;
    line.style.animation = "";
  };

  const render = () => {
    const text = script[String(page)] ?? "";
    line.textContent = text;
    element.hidden = !visible || text === "";
    if (!element.hidden) {
      play();
    }
  };

  return {
    toggle() {
      if (!enabled) {
        return;
      }
      visible = !visible;
      render();
    },
    show(target) {
      page = target;
      render();
    },
    setRate(next) {
      rate = next;
      render();
    },
    text() {
      return script[String(page)] ?? "";
    },
  };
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
