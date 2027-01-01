import {
  createGgDetector,
  ignoresKey,
  isModified,
  keyIntent,
  pageAfter,
  preservesToggleActivation,
  type KeyIntent,
} from "../lib/keymap.ts";
import { isNotesControlDisabled, parseNotesAction } from "../lib/notes-controls.ts";
import { xPostEmbedUrl } from "../lib/x-post.ts";
import { mountEmbeds } from "./embed.ts";
import { focusOf } from "./focus.ts";
import { mountHelp } from "./help.ts";
import { createDot, mountPointer } from "./pointer.ts";
import { toggleFullscreen } from "./fullscreen.ts";
import { createIntentSender } from "./intents.ts";
import { createSync } from "./sync.ts";
import { mountTimer } from "./timer.ts";
import { listenToggleStates } from "./toggles.ts";

export function mountNotes(notes: HTMLElement): void {
  const slug = notes.dataset.deck ?? "";
  const total = Number(notes.dataset.total ?? 1);
  const groups = [...notes.querySelectorAll<HTMLElement>(".notes-group")];
  const counter = notes.querySelector<HTMLElement>("[data-counter]");
  const currentPage = counter?.querySelector<HTMLElement>("[data-counter-current]") ?? null;
  const totalPages = counter?.querySelector<HTMLElement>("[data-counter-total]") ?? null;
  const previousButton = notes.querySelector<HTMLButtonElement>('[data-notes-action="previous"]');
  const nextButton = notes.querySelector<HTMLButtonElement>('[data-notes-action="next"]');
  const telopButton = notes.querySelector<HTMLButtonElement>('[data-notes-action="telop"]');
  const speechButton = notes.querySelector<HTMLButtonElement>('[data-notes-action="speech"]');
  const gg = createGgDetector();

  listenToggleStates(slug, ({ telop, speech }) => {
    telopButton?.setAttribute("aria-pressed", String(telop));
    speechButton?.setAttribute("aria-pressed", String(speech));
  });

  document.addEventListener("focusin", () => gg.reset());
  document.addEventListener("focusout", () => gg.reset());
  const timer = mountTimer(slug, [...document.querySelectorAll<HTMLElement>("[data-timer]")]);
  const help = mountHelp(document.querySelector<HTMLDialogElement>("[data-help]"));
  const intents = createIntentSender(slug);
  let page = Number(notes.dataset.page ?? 1);
  const dots = new Map<number, ReturnType<typeof createDot>>();

  timer.onPageChange(page);

  for (const group of groups) {
    const preview = group.querySelector<HTMLElement>(".notes-preview:not(.notes-preview-next)");
    if (preview === null) {
      continue;
    }

    const dot = createDot(preview);
    dots.set(Number(group.dataset.notesPage), dot);

    mountPointer({
      element: preview,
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
  }

  const sync = createSync({
    deck: slug,
    onRemote(state) {
      if (state.page !== null) {
        show(state.page, { publish: false });
      }
      dots.get(page)?.follow(state.pointer);
    },
  });

  const activateGroup = (target: number) => {
    const active = groups.find((group) => Number(group.dataset.notesPage) === target);

    for (const group of groups) {
      if (group === active) {
        materializeEmbeds(group);
      } else {
        dematerializeEmbeds(group);
      }
    }

    if (active !== undefined) {
      mountEmbeds(active);
    }
  };

  const syncEdgeButtons = (currentPage: number) => {
    if (previousButton !== null) {
      previousButton.disabled = isNotesControlDisabled("previous", currentPage, total);
    }
    if (nextButton !== null) {
      nextButton.disabled = isNotesControlDisabled("next", currentPage, total);
    }
  };

  const show = (target: number, options: { publish?: boolean } = {}) => {
    const { publish = true } = options;
    const next = Math.min(total, Math.max(1, target));
    if (next === page && notes.dataset.page === String(next)) {
      return;
    }

    page = next;
    notes.dataset.page = String(next);
    notes.dataset.hasNext = String(
      groups.find((group) => Number(group.dataset.notesPage) === next)?.dataset.hasNext,
    );

    for (const group of groups) {
      group.hidden = Number(group.dataset.notesPage) !== next;
    }
    activateGroup(next);
    for (const dot of dots.values()) {
      dot.show(null);
    }

    if (currentPage !== null) {
      currentPage.textContent = String(next);
    }
    if (totalPages !== null) {
      totalPages.textContent = String(total);
    }
    syncEdgeButtons(next);
    document.title = document.title.replace(/\d+ \/ \d+$/, `${next} / ${total}`);
    window.history.replaceState(null, "", `/${slug}/notes/${next}/`);
    timer.onPageChange(next);

    if (publish) {
      sync.publish({ page: next, selection: "", pointer: null });
    }
  };

  const go = (target: number) => show(target);

  const applyIntent = (intent: KeyIntent) => {
    if (intent === "telop" || intent === "speech") {
      intents.send(intent);
      return;
    }
    if (intent === "next" || intent === "previous" || intent === "first" || intent === "last") {
      go(pageAfter(page, total, intent));
    }
  };

  notes.addEventListener("click", (event) => {
    gg.reset();
    if (!(event.target instanceof Element)) {
      return;
    }

    const control = event.target.closest("[data-notes-action]");
    if (control !== null) {
      const action = parseNotesAction(control.getAttribute("data-notes-action"));
      if (action !== null) {
        applyIntent(action);
      }
      return;
    }

    if (event.target.closest("[data-notes-next-preview]") !== null) {
      applyIntent("next");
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

    if (intent === "pending-g") {
      if (event.repeat) {
        return;
      }
      if (gg.press(event.timeStamp)) {
        event.preventDefault();
        go(1);
      }
      return;
    }
    if (intent === "none") {
      return;
    }

    event.preventDefault();

    if (intent === "fullscreen") {
      toggleFullscreen();
      return;
    }
    if (intent === "help") {
      help.toggle();
      return;
    }
    applyIntent(intent);
  });

  const publishPage = () => sync.publish({ page, selection: "", pointer: null });

  activateGroup(page);

  if (page !== 1) {
    publishPage();
    sync.start();
    return;
  }

  void sync.join().then((state) => {
    const joined =
      page === 1 && state?.deck === slug && state.page !== null ? state.page : undefined;
    if (joined !== undefined) {
      show(joined, { publish: false });
    }
    publishPage();
    sync.start();
  });
}

function materializeEmbeds(group: HTMLElement): void {
  for (const figure of group.querySelectorAll<HTMLElement>("[data-x-post]")) {
    if (figure.querySelector("iframe") !== null) {
      continue;
    }

    const statusId = figure.dataset.xPost ?? "";
    if (statusId === "") {
      continue;
    }

    const iframe = document.createElement("iframe");
    iframe.src = figure.dataset.embedSrc ?? xPostEmbedUrl(statusId);
    iframe.title = `X のポスト ${statusId}`;
    iframe.loading = "lazy";
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute("allowfullscreen", "");
    iframe.referrerPolicy = "no-referrer";
    figure.append(iframe);
  }
}

function dematerializeEmbeds(group: HTMLElement): void {
  for (const figure of group.querySelectorAll<HTMLElement>("[data-x-post]")) {
    figure.querySelector("iframe")?.remove();
  }
}
