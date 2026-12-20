import { describe, expect, test } from "vitest";

import { parseDeck } from "../../app/lib/parse-deck.ts";

const deckOf = (page: string) => `---
title: Deck
slide: true
---

${page}
`;

describe("the speaker notes directive", () => {
  test("keeps a second directive line as part of the notes", () => {
    const deck = parseDeck(
      deckOf(`## One

::speaker-notes::
first line
::speaker-notes::
second line`),
    );

    expect(deck.pages[0]?.notes).toContain("first line");
    expect(deck.pages[0]?.notes).toContain("::speaker-notes::");
    expect(deck.pages[0]?.notes).toContain("second line");
  });

  test("ignores a directive inside a code fence", () => {
    const deck = parseDeck(deckOf("## One\n\n```\n::speaker-notes::\n```\n\nstill on the slide"));

    expect(deck.pages[0]?.notes).toBe("");
    expect(JSON.stringify(deck.pages[0]?.content)).toContain("still on the slide");
  });

  test("recognises the directive after other content on the page", () => {
    const deck = parseDeck(
      deckOf(`## One

some body text

::speaker-notes::
talk about the body`),
    );

    expect(deck.pages[0]?.notes).toBe("talk about the body");
    expect(JSON.stringify(deck.pages[0]?.content)).not.toContain("talk about the body");
  });
});

describe("a directive that shares its paragraph with the slide body", () => {
  test("keeps the body written above the directive", () => {
    const deck = parseDeck(
      deckOf(`## One

body text
::speaker-notes::
private notes`),
    );

    const content = JSON.stringify(deck.pages[0]?.content);
    expect(content).toContain("body text");
    expect(content).not.toContain("private notes");
    expect(deck.pages[0]?.notes).toBe("private notes");
  });

  test("keeps the body when emphasis precedes the directive", () => {
    const deck = parseDeck(
      deckOf(`## One

**bold** intro
::speaker-notes::
private notes`),
    );

    const content = JSON.stringify(deck.pages[0]?.content);
    expect(content).toContain("intro");
    expect(content).not.toContain("private notes");
    expect(deck.pages[0]?.notes).toBe("private notes");
  });

  test("leaves inline code that spells a marker on the slide", () => {
    const deck = parseDeck(deckOf("`::center::`"));

    expect(JSON.stringify(deck.pages[0]?.content)).toContain("::center::");
    expect(deck.pages[0]?.marker.layout).toBe("default");
  });
});
