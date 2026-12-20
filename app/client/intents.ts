import type { KeyIntent } from "../lib/keymap.ts";

const CHANNEL_NAME = "slides-intent";

export type RemoteIntent = Extract<KeyIntent, "telop" | "speech">;

const isRemoteIntent = (value: unknown): value is RemoteIntent =>
  value === "telop" || value === "speech";

export function createIntentSender(deck: string): { send(intent: RemoteIntent): void } {
  const channel =
    typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(CHANNEL_NAME);

  return {
    send(intent) {
      channel?.postMessage({ deck, intent });
    },
  };
}

export function listenIntents(deck: string, run: (intent: RemoteIntent) => void): () => void {
  if (typeof BroadcastChannel === "undefined") {
    return () => {};
  }

  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    const data = event.data as { deck?: unknown; intent?: unknown } | null;
    if (data?.deck !== deck || !isRemoteIntent(data.intent)) {
      return;
    }

    run(data.intent);
  });

  return () => channel.close();
}
