import {
  emptySlideState,
  parseSlideState,
  type Pointer,
  type SlideState,
} from "../lib/slide-state.ts";

const POLL_INTERVAL_MS = 300;
const BACKOFF_INTERVAL_MS = 1000;
const CHANNEL_NAME = "slides-state";

export type PublishPatch = {
  page: number;
  selection?: string;
  pointer?: Pointer | null;
};

export type Sync = {
  join(): Promise<SlideState | undefined>;
  start(): void;
  stop(): void;
  publish(patch: PublishPatch): void;
};

export type SyncOptions = {
  deck: string;
  onRemote(state: SlideState): void;
};

const isStaticPage = () => document.documentElement.dataset.static === "true";

const storageKey = (deck: string) => `slides:state:${deck}`;

const parseRaw = (raw: string | null): SlideState | undefined => {
  if (raw === null) {
    return undefined;
  }

  try {
    return parseSlideState(JSON.parse(raw));
  } catch {
    return undefined;
  }
};

const readStored = (key: string): SlideState | undefined => {
  try {
    return parseRaw(window.localStorage.getItem(key));
  } catch {
    return undefined;
  }
};

const writeStored = (key: string, state: SlideState) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch (error) {
    console.warn("current slide could not be remembered", error);
  }
};

export function createSync({ deck, onRemote }: SyncOptions): Sync {
  const channel =
    typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL_NAME) : undefined;
  let lastSeen = "";
  let known = emptySlideState();
  let delay = POLL_INTERVAL_MS;
  let timeout: number | undefined;
  let stopped = false;
  let sending: Promise<void> = Promise.resolve();

  const accept = (state: SlideState | undefined) => {
    if (stopped || state === undefined) {
      return;
    }
    if (state.deck !== deck || state.updatedAt === null || state.updatedAt <= lastSeen) {
      return;
    }

    lastSeen = state.updatedAt;
    known = state;
    onRemote(state);
  };

  const joinable = (state: SlideState | undefined): SlideState | undefined => {
    if (state === undefined || state.deck !== deck || state.updatedAt === null) {
      return undefined;
    }
    if (state.updatedAt <= lastSeen) {
      return undefined;
    }

    lastSeen = state.updatedAt;
    known = state;
    return state;
  };

  const poll = async () => {
    try {
      const response = await fetch("/__current-slide?format=json", {
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`current slide responded with ${response.status}`);
      }
      accept(parseSlideState(await response.json()));
      delay = POLL_INTERVAL_MS;
    } catch (error) {
      delay = BACKOFF_INTERVAL_MS;
      console.warn("current slide polling failed", error);
    }

    schedule();
  };

  const schedule = () => {
    if (stopped) {
      return;
    }
    timeout = window.setTimeout(() => void poll(), delay);
  };

  channel?.addEventListener("message", (event: MessageEvent<unknown>) => {
    accept(parseSlideState(event.data));
  });

  const key = storageKey(deck);
  const isStatic = isStaticPage();

  window.addEventListener("storage", (event) => {
    if (event.key === key) {
      accept(parseRaw(event.newValue));
    }
  });

  return {
    async join() {
      if (isStatic) {
        return joinable(readStored(key));
      }

      try {
        const response = await fetch("/__current-slide?format=json", {
          headers: { accept: "application/json" },
        });
        if (!response.ok) {
          throw new Error(`current slide responded with ${response.status}`);
        }
        return joinable(parseSlideState(await response.json()));
      } catch (error) {
        console.warn("current slide polling failed", error);
        return undefined;
      }
    },
    start() {
      if (isStatic) {
        accept(readStored(key));
        return;
      }
      schedule();
    },
    stop() {
      stopped = true;
      window.clearTimeout(timeout);
      channel?.close();
    },
    publish(patch) {
      const body: SlideState = {
        deck,
        page: patch.page,
        selection: patch.selection ?? known.selection,
        pointer: patch.pointer === undefined ? known.pointer : patch.pointer,
        updatedAt: new Date().toISOString(),
      };

      known = body;
      if (body.updatedAt !== null) {
        lastSeen = body.updatedAt;
      }
      channel?.postMessage(body);

      if (isStatic) {
        writeStored(key, body);
        return;
      }

      sending = sending.then(async () => {
        try {
          const response = await fetch("/__current-slide", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
            keepalive: true,
          });
          if (!response.ok) {
            throw new Error(`current slide post responded with ${response.status}`);
          }
        } catch (error) {
          console.warn("current slide update failed", error);
        }
      });
    },
  };
}
