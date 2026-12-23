import { describe, expect, test } from "vitest";

import { loadDecks, type RouteModule } from "../../app/lib/decks.ts";
import { renderNotes } from "../../app/lib/notes.ts";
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
  test("renders inline math as KaTeX HTML", () => {
    const html = page(1);

    expect(html).toContain('class="katex"');
    expect(html).toContain('class="katex-html"');
    expect(html).not.toContain("$E = mc^2$");
  });

  test("renders display math with braces intact", () => {
    const html = page(2);

    expect(html).toContain('class="katex-display"');
    expect(html).toContain('class="katex"');
    expect(html).toContain('class="mfrac"');
    expect(html).toContain('class="mord sqrt"');
    expect(html).not.toContain("\\frac");
    expect(html).not.toContain("\\sqrt");
  });

  test("leaves code fences and inline code literal", () => {
    const html = page(3);

    expect(html).toContain("$a + b$");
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
    expect(html).not.toContain("\\frac");
  });

  test("keeps code literal in speaker notes", () => {
    const html = renderNotes("`$x + y$`");

    expect(html).toContain("<code>$x + y$</code>");
    expect(html).not.toContain('class="katex"');
  });
});
