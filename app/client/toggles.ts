const CHANNEL_NAME = "slides-toggles";

export type ToggleState = {
  telop: boolean;
  speech: boolean;
};

type ToggleStateMessage = {
  deck: string;
  state: ToggleState;
};

const isToggleState = (value: unknown): value is ToggleState => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const state = value as Record<string, unknown>;
  return typeof state.telop === "boolean" && typeof state.speech === "boolean";
};

export function createTogglePublisher(
  deck: string,
  current: () => ToggleState,
): { publish(): void } {
  const channel =
    typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(CHANNEL_NAME);

  channel?.addEventListener("message", (event: MessageEvent<unknown>) => {
    const data = event.data as { deck?: unknown; query?: unknown } | null;
    if (data?.deck !== deck || data.query !== "toggles") {
      return;
    }

    channel?.postMessage({ deck, state: current() } satisfies ToggleStateMessage);
  });

  return {
    publish() {
      channel?.postMessage({ deck, state: current() } satisfies ToggleStateMessage);
    },
  };
}

export function listenToggleStates(deck: string, onState: (state: ToggleState) => void): void {
  if (typeof BroadcastChannel === "undefined") {
    return;
  }

  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    const data = event.data as { deck?: unknown; state?: unknown } | null;
    if (data?.deck !== deck || !isToggleState(data.state)) {
      return;
    }

    onState(data.state);
  });

  channel.postMessage({ deck, query: "toggles" });
}
