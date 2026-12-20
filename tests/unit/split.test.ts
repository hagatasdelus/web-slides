import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, test } from "vitest";

import { parseDeck } from "../../app/lib/parse-deck.ts";
import { splitPages } from "../../app/lib/split-pages.ts";

const source = [
  "---",
  "title: Smoke",
  "slide: true",
  "---",
  "",
  "# One",
  "",
  "```ts",
  "const range = 'A---B'",
  "---",
  "const after = 2",
  "```",
  "",
  "---",
  "",
  "# Two",
  "",
  "---",
  "",
  "# Three",
  "",
].join("\n");

describe("page splitting", () => {
  test("splits top-level thematic breaks into pages", () => {
    const deck = parseDeck(source);

    expect(deck.pages).toHaveLength(3);
    expect(deck.pages.map((page) => page.page)).toEqual([1, 2, 3]);
  });

  test("keeps a thematic break inside a fenced code block", () => {
    const deck = parseDeck(source);
    const code = deck.pages[0]?.content.find((node) => node.type === "code");

    expect(code).toBeDefined();
    expect(code?.type === "code" ? code.value : "").toContain("A---B");
    expect(code?.type === "code" ? code.value : "").toContain("---");
    expect(code?.type === "code" ? code.value : "").toContain("const after = 2");
  });

  test("keeps a thematic break inside an indented code block", () => {
    // MDX does not produce indented code blocks, so this checks the tree walk
    // that the MDX pipeline also goes through.
    const source = ["# One", "", "    ---", "", "---", "", "# Two", ""].join("\n");
    const tree = unified().use(remarkParse).parse(source);
    const pages = splitPages(tree.children, source);

    expect(pages).toHaveLength(2);
    const code = pages[0]?.content.find((node) => node.type === "code");
    expect(code?.type === "code" ? code.value : "").toBe("---");
  });

  test("reads frontmatter out of the first page", () => {
    const deck = parseDeck(source);

    expect(deck.frontmatter).toEqual({ title: "Smoke", slide: true });
  });

  test("recognises markers and speaker notes in a CRLF deck", () => {
    const crlf = [
      "---",
      "title: Smoke",
      "slide: true",
      "---",
      "",
      "::title::",
      "Intro text",
      "",
      "::speaker-notes::",
      "note one",
      "",
      "---",
      "",
      "# Two",
      "",
    ].join("\r\n");

    const deck = parseDeck(crlf);

    expect(deck.pages).toHaveLength(2);
    expect(deck.pages[0]?.marker.layout).toBe("title");
    expect(deck.pages[0]?.notes).toBe("note one");
    expect(JSON.stringify(deck.pages[0]?.content)).not.toContain("::title::");
    expect(JSON.stringify(deck.pages[0]?.content)).toContain("Intro text");
  });

  test("treats a file without frontmatter as a single page", () => {
    const deck = parseDeck("# Hello\n");

    expect(deck.frontmatter).toBeUndefined();
    expect(deck.pages).toHaveLength(1);
  });
});
