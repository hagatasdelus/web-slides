import { describe, expect, test } from "vitest";

import { loadDecks, type RouteModule } from "../../app/lib/decks.ts";
import { renderNotes } from "../../app/lib/notes.ts";
import { parseDeck } from "../../app/lib/parse-deck.ts";
import { renderDeckPreviews } from "../../app/lib/render-deck.ts";

const modules = import.meta.glob("/tests/fixtures/math-deck.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;
const deck = loadDecks(modules).decks.find((entry) => entry.slug === "math-deck");

if (deck === undefined) {
  throw new Error("the math fixture deck is missing");
}

const previews = renderDeckPreviews(deck);
const page = (number: number) => previews[number - 1] ?? "";

describe("LaTeX math rendering", () => {
  test("renders inline math as KaTeX HTML with MathML", () => {
    const html = page(1);

    expect(html).toContain('class="katex"');
    expect(html).toContain('class="katex-mathml"');
    expect(html).toContain('class="katex-html"');
    expect(html).toContain("<math");
    expect(html).not.toContain("$E = mc^2$");
  });

  test("renders display math with braces intact", () => {
    const html = page(2);

    expect(html).toContain('class="katex-display"');
    expect(html).toContain('class="katex"');
    expect(html).toContain('class="katex-mathml"');
    expect(html).toContain('class="mfrac"');
    expect(html).toContain("<mfrac>");
    expect(html).toContain('class="mord sqrt"');
    expect(html).not.toContain("$$");
  });

  test("leaves code fences and inline code literal", () => {
    const html = page(3);

    expect(html).toContain("$a + b$");
    expect(html).toContain("$c + d$");
    expect(html).toContain("<code>$x + y$</code>");
    expect(html).not.toContain('class="katex"');
  });

  test("renders invalid TeX as a per-formula error instead of failing the build", () => {
    const html = page(4);

    expect(html).toContain('class="katex-error"');
    expect(html).toContain("\\frac{");
  });

  test("treats dollar pairs as math and keeps escaped dollars literal", () => {
    const currency = page(5);
    const escaped = page(6);

    expect(currency).toContain('class="katex"');
    expect(currency).toContain("200");
    expect(escaped).toContain("$100 と $200");
    expect(escaped).not.toContain('class="katex"');
  });

  test("renders math in speaker notes", () => {
    const notes = deck.slides[6]?.notes ?? "";
    const html = renderNotes(notes);

    expect(html).toContain('class="katex"');
    expect(html).not.toContain("$a^2 + b^2 = c^2$");
  });

  test("renders display math in speaker notes", () => {
    const html = renderNotes("$$\n\\frac{1}{2}\n$$");

    expect(html).toContain('class="katex-display"');
    expect(html).toContain('class="katex-mathml"');
    expect(html).toContain("<mfrac>");
  });

  test("keeps code literal in speaker notes", () => {
    const html = renderNotes("`$x + y$`");

    expect(html).toContain("<code>$x + y$</code>");
    expect(html).not.toContain('class="katex"');
  });

  test("keeps a math-language code fence literal in speaker notes", () => {
    const html = renderNotes("```math\n$a + b$\n```");

    expect(html).toContain('<code class="language-math">$a + b$');
    expect(html).not.toContain('class="katex"');
  });

  test("does not confuse a math-fence language with the protected fence", () => {
    const html = renderNotes("```math-fence\n$a + b$\n```");

    expect(html).toContain('<code class="language-math-fence">$a + b$');
    expect(html).not.toContain('class="katex"');
  });

  test("rejects a math block that crosses a slide boundary", () => {
    expect(() =>
      parseDeck(`---
title: Deck
slide: true
---

## One

$$
\\frac{1}{

---

## Two
`),
    ).toThrow(/slide boundary/);
  });

  test("rejects a math block that swallows speaker notes", () => {
    expect(() =>
      parseDeck(`---
title: Deck
slide: true
---

## One

$$
x
::speaker-notes:: secret
$$
`),
    ).toThrow(/speaker-notes/);
  });

  test("rejects an indented speaker notes marker swallowed by math", () => {
    expect(() =>
      parseDeck(`---
title: Deck
slide: true
---

## One

$$
x
   ::speaker-notes::
secret
$$
`),
    ).toThrow(/speaker-notes/);
  });

  test("rejects a CR-only deck whose slide boundary is swallowed", () => {
    const source = [
      "---",
      "title: Deck",
      "slide: true",
      "---",
      "",
      "## One",
      "",
      "$$",
      "x",
      "",
      "---",
      "",
      "## Two",
    ].join("\r");

    expect(() => parseDeck(source)).toThrow(/slide boundary/);
  });

  test("allows a closed display math block containing a separator-like line", () => {
    const parsed = parseDeck(`---
title: Deck
slide: true
---

## One

$$
x
---
$$

::speaker-notes::
note
`);

    expect(parsed.pages).toHaveLength(1);
    expect(JSON.stringify(parsed.pages[0]?.content)).toContain("---");
    expect(parsed.pages[0]?.notes).toBe("note");
  });

  test("rejects an unclosed block whose content ends with dollar signs", () => {
    expect(() =>
      parseDeck(`---
title: Deck
slide: true
---

## One

$$
x$$

---

## Two
`),
    ).toThrow(/slide boundary/);
  });

  test("keeps a later notes directive inside display math in the notes", () => {
    const parsed = parseDeck(`---
title: Deck
slide: true
---

## One

::speaker-notes::
first

$$
x
::speaker-notes::
third
$$
`);

    expect(parsed.pages[0]?.notes).toContain("third");
    expect(parsed.pages[0]?.notes).toContain("$$");
  });

  test("does not apply slide boundary rejection to ordinary pages", () => {
    const parsed = parseDeck(`---
title: Page
---

## Heading

$$
x
---
::speaker-notes::
$$
`);

    expect(parsed.pages).toHaveLength(1);
  });

  test("reports the original source line after a multiline X embed", () => {
    const lines = [
      "---",
      "title: Deck",
      "slide: true",
      "---",
      "",
      "## One",
      "",
      '<blockquote class="twitter-tweet"><p>line one',
      "",
      'line two</p>&mdash; Example (@example) <a href="https://x.com/example/status/1234567890123456789">date</a></blockquote>',
      "",
      "$$",
      "x",
      "---",
      "## Two",
    ];
    const expectedLine = lines.indexOf("$$") + 1;

    expect(() => parseDeck(lines.join("\n"))).toThrow(
      new RegExp(`line ${expectedLine}: close the math block before a slide boundary`),
    );
  });
});
