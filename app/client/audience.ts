import {
  createGgDetector,
  ignoresKey,
  isModified,
  keyIntent,
  pageAfter,
  preservesToggleActivation,
} from "../lib/keymap.ts";
import { containsPoint, normalizePoint, swipeIntent, tapIntent } from "../lib/pointer.ts";
import { focusOf } from "./focus.ts";
import { mountHelp } from "./help.ts";
import { listenIntents } from "./intents.ts";
import { createDot, mountPointer } from "./pointer.ts";
import { toggleFullscreen } from "./fullscreen.ts";
import { createLightTable } from "./light-table.ts";
import { createSpeech, SPEECH_RATE } from "./speech.ts";
import { mountSlideFit } from "./fit.ts";
import { createSync } from "./sync.ts";
import { createTelop } from "./telop.ts";
import { mountTimer } from "./timer.ts";
import { createTogglePublisher } from "./toggles.ts";
import { followVerticalMode, isUpright } from "./vertical.ts";

const TAP_SLOP_PX = 10;

type Gesture = {
  x: number;
  y: number;
  id: number;
  target: EventTarget | null;
  cancelled: boolean;
};

const actionName = (value: string | undefined): "telop" | "speech" | undefined => {
  switch (value) {
    case "telop":
    case "speech":
      return value;
    default:
      return undefined;
  }
};

export function mountAudience(deck: HTMLElement): void {
  const slug = deck.dataset.deck ?? "";
  mountSlideFit(deck);
  const slides = [...deck.querySelectorAll<HTMLElement>(".slide")];
  const total = Number(deck.dataset.total ?? slides.length);
  const counter = document.querySelector<HTMLElement>("[data-counter]");
  const currentPage = counter?.querySelector<HTMLElement>("[data-counter-current]") ?? null;
  const totalPages = counter?.querySelector<HTMLElement>("[data-counter-total]") ?? null;
  const progress = document.querySelector<HTMLElement>("[data-progress]");
  const telopElement = document.querySelector<HTMLElement>(".telop");
  const actionBar = document.querySelector<HTMLElement>("body > main.stage > .mobile-actions");
  const actionButton = (name: "telop" | "speech") =>
    actionBar?.querySelector<HTMLButtonElement>(`button[data-action="${name}"]`) ?? null;
  let telopButton = actionButton("telop");
  const speechButton = actionButton("speech");
  const telopEnabled = document.documentElement.dataset.telop === "true";
  const gg = createGgDetector();

  if (!telopEnabled) {
    telopButton?.remove();
    telopButton = null;
  }

  document.addEventListener("focusin", () => gg.reset());
  document.addEventListener("focusout", () => gg.reset());
  const help = mountHelp(document.querySelector<HTMLDialogElement>("[data-help]"));
  const speech = createSpeech(deck, { audioSrc: (target) => `/audio/${slug}/${target}.mp3` });
  const dot = createDot(deck);
  const timer = mountTimer(slug, [...document.querySelectorAll<HTMLElement>("[data-timer]")]);
  let page = Number(deck.dataset.page ?? 1);
  let telopOn = telopEnabled;
  let lightTableOpen = false;
  let voiceOn = false;
  let start: Gesture | undefined;
  const togglePublisher = createTogglePublisher(slug, () => ({
    telop: telopOn,
    speech: voiceOn,
  }));

  const paintActions = () => {
    if (telopButton !== null) {
      telopButton.setAttribute("aria-pressed", String(telopOn));
      telopButton.disabled = lightTableOpen;
    }
    if (speechButton !== null) {
      speechButton.setAttribute("aria-pressed", String(voiceOn));
      speechButton.disabled = lightTableOpen;
    }
    togglePublisher.publish();
  };

  paintActions();

  const activeSlide = () => slides.find((slide) => Number(slide.dataset.page) === page);

  followVerticalMode(
    document.querySelector<HTMLButtonElement>("body > main.stage > .vertical-toggle"),
    (vertical) => {
      start = undefined;
      if (vertical) {
        activeSlide()?.scrollIntoView({ block: "center" });
      }
    },
    () => gg.reset(),
  );

  const path = (target: number) => `/${slug}/${target}/`;

  const paint = () => {
    for (const slide of slides) {
      slide.classList.toggle("active", Number(slide.dataset.page) === page);
    }
    deck.dataset.page = String(page);
    if (currentPage !== null) {
      currentPage.textContent = String(page);
    }
    if (totalPages !== null) {
      totalPages.textContent = String(total);
    }
    if (progress !== null) {
      progress.style.transform = `scaleX(${(page / total).toFixed(4)})`;
    }
  };

  const show = (target: number, options: { publish?: boolean; url?: boolean } = {}) => {
    const { publish = true, url = true } = options;
    page = Math.min(total, Math.max(1, target));
    paint();
    lightTable.sync();
    timer.onPageChange(page);
    if (isUpright()) {
      activeSlide()?.scrollIntoView({ block: "center" });
    }
    speech.stop();
    dot.show(null);
    if (telopScript !== undefined) {
      void telopScript.then((telop) => {
        telop?.update({ page, rate: 1 });
      });
    }
    if (voiceOn) {
      void playVoice(page);
    }

    if (url) {
      history.pushState({ page }, "", path(page));
    }
    if (publish) {
      sync.publish({ page, selection: "", pointer: null });
    }
  };

  const lightTable = createLightTable({
    slides,
    background: deck,
    container: deck.parentElement ?? document.body,
    current: () => page,
    onJump: (target) => show(target),
    onOpen: () => speech.stop(),
    onChange: (open) => {
      lightTableOpen = open;
      paintActions();
    },
  });

  const sync = createSync({
    deck: slug,
    onRemote(state) {
      if (state.page !== null && state.page !== page) {
        show(state.page, { publish: false });
      }
      dot.follow(state.pointer);
    },
  });

  const telopScript =
    telopElement === null ? undefined : createTelop(slug, telopElement, telopEnabled);

  void telopScript?.then((telop) => {
    if (telop === undefined) {
      telopButton?.remove();
      telopOn = false;
      paintActions();
      return;
    }
    telopOn = telop.isVisible();
    paintActions();
  });

  const playVoice = async (target: number) => {
    const telop = await telopScript;
    if (!voiceOn || target !== page) {
      return;
    }

    speech.play(target, telop?.text() ?? "");
    telop?.update({ rate: speech.isSpeaking() ? SPEECH_RATE : 1 });
  };

  const toggleVoice = () => {
    voiceOn = !voiceOn;
    paintActions();
    if (!voiceOn) {
      speech.stop();
      void telopScript?.then((telop) => telop?.update({ rate: 1 }));
      return;
    }

    void playVoice(page);
  };

  const handle = (intent: ReturnType<typeof keyIntent>): boolean => {
    const target = pageAfter(page, total, intent);
    if (target !== page) {
      show(target);
      return true;
    }

    switch (intent) {
      case "fullscreen":
        toggleFullscreen();
        return true;
      case "light-table":
        lightTable.toggle();
        return true;
      case "telop":
        void telopScript?.then((telop) => {
          if (telop === undefined) {
            return;
          }
          telop.toggle();
          telopOn = telop.isVisible();
          paintActions();
        });
        return true;
      case "speech":
        toggleVoice();
        return true;
      case "help":
        help.toggle();
        return true;
      default:
        return intent !== "none";
    }
  };

  actionBar?.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("button[data-action]")
        : null;
    const name = actionName(button?.dataset.action);
    if (name === undefined || lightTableOpen) {
      return;
    }
    gg.reset();
    handle(name);
  });

  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === null) {
      speech.stop();
    }
  });

  window.addEventListener("keydown", (event) => {
    const focus = focusOf(event.target);
    if (isModified(event) || ignoresKey(focus)) {
      return;
    }
    if (preservesToggleActivation(focus, event.key)) {
      gg.reset();
      return;
    }

    const intent = keyIntent(event.key);

    if (intent !== "pending-g") {
      gg.reset();
    }

    if (help.isOpen()) {
      if (intent === "help") {
        event.preventDefault();
        help.close();
        return;
      }
      if (intent !== "none") {
        event.preventDefault();
      }
      return;
    }

    if (lightTable.isOpen() && intent !== "light-table") {
      if (intent !== "none" && !lightTable.contains(event.target)) {
        event.preventDefault();
      }
      return;
    }

    if (intent === "pending-g") {
      if (event.repeat) {
        return;
      }
      if (gg.press(event.timeStamp)) {
        event.preventDefault();
        show(1);
      }
      return;
    }
    if (intent === "none") {
      return;
    }

    event.preventDefault();
    handle(intent);
  });

  mountPointer({
    element: deck,
    onMove(pointer) {
      dot.show(pointer);
    },
    onSend(pointer) {
      sync.publish({ page, pointer });
    },
    onLeave() {
      dot.show(null);
    },
  });

  listenIntents(slug, (intent) => handle(intent));

  deck.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") {
      return;
    }

    if (start !== undefined) {
      start.cancelled = true;
      return;
    }
    start = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
      target: event.target,
      cancelled: false,
    };
  });

  deck.addEventListener("pointercancel", (event) => {
    if (start !== undefined && event.pointerId === start.id) {
      start = undefined;
    }
  });

  deck.addEventListener("pointerup", (event) => {
    if (start === undefined || event.pointerId !== start.id) {
      return;
    }
    const origin = start;
    start = undefined;
    if (origin.cancelled) {
      return;
    }

    if (isUpright() || isInteractive(origin.target) || lightTable.isOpen()) {
      return;
    }

    const swipe = swipeIntent(origin.x, origin.y, event.clientX, event.clientY);
    if (swipe.kind !== "none") {
      show(page + (swipe.kind === "next" ? 1 : -1));
      return;
    }

    const moved = Math.abs(event.clientX - origin.x) + Math.abs(event.clientY - origin.y);
    if (moved > TAP_SLOP_PX) {
      return;
    }

    const rect = deck.getBoundingClientRect();
    if (!containsPoint(rect, event.clientX, event.clientY)) {
      return;
    }

    const tap = tapIntent(normalizePoint(rect, event.clientX, event.clientY).x, 1);
    show(page + (tap.kind === "next" ? 1 : -1));
  });

  window.addEventListener("popstate", () => {
    const pathname = window.location.pathname;
    if (pathname === `/${slug}` || pathname === `/${slug}/`) {
      show(1, { publish: false, url: false });
      return;
    }
    const match = /^\/([^/]+)\/(\d+)\/?$/.exec(pathname);
    if (match?.[2] !== undefined) {
      show(Number(match[2]), { publish: false, url: false });
    }
  });

  let selectionTimeout = 0;

  document.addEventListener("selectionchange", () => {
    window.clearTimeout(selectionTimeout);
    selectionTimeout = window.setTimeout(() => {
      sync.publish({ page, selection: window.getSelection()?.toString() ?? "" });
    }, 300);
  });

  const enteredWithoutPage =
    window.location.pathname === `/${slug}` || window.location.pathname === `/${slug}/`;

  if (page === 1 && enteredWithoutPage) {
    // Joining records the current state's timestamp without applying its page,
    // so the first poll in start() ignores it and only later changes follow.
    void sync.join().then(() => {
      timer.reset();
      show(page, { publish: false, url: false });
      sync.start();
    });
    return;
  }

  if (page === 1) {
    void sync.join().then((state) => {
      const joined =
        page === 1 && state?.deck === slug && state.page !== null ? state.page : undefined;
      show(joined ?? page, { publish: joined === undefined, url: joined !== undefined });
      sync.start();
    });
    return;
  }

  show(page, { publish: true, url: false });
  sync.start();
}

const isInteractive = (target: EventTarget | null): boolean => {
  const element = target instanceof Element ? target : null;

  return element?.closest("a, button, input, summary, .code-block, .light-table") !== null;
};
