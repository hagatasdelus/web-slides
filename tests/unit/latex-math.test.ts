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
});
