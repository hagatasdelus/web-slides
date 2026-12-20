import { describe, expect, test } from "vitest";

import { parseDeck } from "../../app/lib/parse-deck.ts";
import { renderNotes } from "../../app/lib/notes.ts";

describe("speaker notes", () => {
  test("reads the notes that follow the directive", () => {
    const deck = parseDeck(`---
title: Deck
slide: true
---

## One

::speaker-notes::
página uno

---

## Two
`);

    expect(deck.pages[0]?.notes).toBe("página uno");
    expect(deck.pages[1]?.notes).toBe("");
  });

  test("drops the notes from the page content", () => {
    const deck = parseDeck(`---
title: Deck
slide: true
---

## One

::speaker-notes::
only for me
`);

    expect(JSON.stringify(deck.pages[0]?.content)).not.toContain("only for me");
  });

  test("renders the notes as html", () => {
    expect(renderNotes("- one\n- two")).toBe("<ul>\n<li>one</li>\n<li>two</li>\n</ul>");
  });

  test("renders empty notes as an empty string", () => {
    expect(renderNotes("  \n")).toBe("");
  });

  test("removes a javascript url from a link", () => {
    expect(renderNotes("[click](javascript:alert)")).not.toContain("javascript:");
  });

  test("removes a javascript url from an image", () => {
    expect(renderNotes("![x](javascript:alert)")).not.toContain("javascript:");
  });

  test("keeps an https link", () => {
    expect(renderNotes("[ok](https://example.com/path)")).toContain(
      'href="https://example.com/path"',
    );
  });

  test("keeps a relative link and a fragment", () => {
    expect(renderNotes("[rel](/slides/1/)")).toContain('href="/slides/1/"');
    expect(renderNotes("[frag](#notes)")).toContain('href="#notes"');
  });
});
