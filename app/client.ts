import "./slide.css";

import { mountAudience } from "./client/audience.ts";
import { mountCopyButtons } from "./client/copy-code.ts";
import { mountEmbeds } from "./client/embed.ts";
import { mountNotes } from "./client/notes.ts";

const audience = document.querySelector<HTMLElement>('.deck[data-mode="audience"]');
const notes = document.querySelector<HTMLElement>(".notes");

if (audience !== null) {
  mountAudience(audience);
}

if (notes !== null) {
  mountNotes(notes);
} else {
  mountEmbeds();
}

mountCopyButtons();

document.documentElement.dataset.client = "ready";
