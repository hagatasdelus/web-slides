import { describe, expect, test } from "vitest";

import { renderNotes } from "../../app/lib/notes.ts";
import { parseDeck } from "../../app/lib/parse-deck.ts";

const deckOf = (page: string) => `---
title: Deck
slide: true
---

${page}
`;

describe("markers inside a notes body", () => {
  test("leaves the slide layout alone", () => {
    const deck = parseDeck(
      deckOf(`## One

body

::speaker-notes::
::center::
remember to breathe`),
    );

    expect(deck.pages[0]?.marker.layout).toBe("default");
    expect(deck.pages[0]?.notes).toContain("::center::");
  });

  test("leaves the slide colours alone", () => {
    const deck = parseDeck(
      deckOf(`## One

::speaker-notes::
::bg=#ff0000::`),
    );

    expect(deck.pages[0]?.marker.style.bg).toBeUndefined();
    expect(deck.pages[0]?.notes).toContain("::bg=#ff0000::");
  });

  test("renders the marker as plain text", () => {
    expect(renderNotes("::title:: one more thing")).toBe("<p>::title:: one more thing</p>");
  });

  test("still reads the rest of the body as markdown", () => {
    const html = renderNotes("::center::\n\n**slow down**");

    expect(html).toContain("<p>::center::</p>");
    expect(html).toContain("<strong>slow down</strong>");
  });
});
