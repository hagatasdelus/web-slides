import { describe, expect, test } from "vitest";

import { Arrow } from "../../app/components/arrow.tsx";
import { loadDecks, type RouteModule } from "../../app/lib/decks.ts";
import { renderDeckBody } from "../../app/lib/render-deck.ts";

const modules = import.meta.glob("/app/routes/demo.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;
const deck = loadDecks(modules).decks.find((entry) => entry.slug === "demo");

if (deck === undefined) {
  throw new Error("the demo deck is missing from app/routes");
}

describe("deck rendering", () => {
  test("renders every page with its page number", () => {
    const html = renderDeckBody(deck, { current: 1 });

    expect(html.match(/<section class="slide/g)).toHaveLength(8);
    expect(html).toContain('data-page="8"');
  });

  test("marks only the current page as active", () => {
    const html = renderDeckBody(deck, { current: 3 });

    expect(html.match(/class="slide[^"]*active/g)).toHaveLength(1);
    expect(html).toMatch(/class="slide center active" data-page="3"/);
  });

  test("renders only the requested pages in preview mode", () => {
    const html = renderDeckBody(deck, { current: 3, mode: "preview", only: [3] });

    expect(html.match(/<section/g)).toHaveLength(1);
    expect(html).toContain('data-page="3"');
  });

  test("keeps speaker notes out of the audience html", () => {
    const html = renderDeckBody(deck, { current: 7 });

    expect(html).not.toContain("このページのノートはここに書く");
    expect(html).not.toContain("speaker-notes");
  });

  test("applies layout and style markers to the section", () => {
    const html = renderDeckBody(deck, { current: 1 });
    const background = renderDeckBody(deck, { current: 5 });

    expect(html).toContain('data-layout="title"');
    expect(background).toContain("--slide-bg: #1b1030");
  });

  test("renders the title page from the deck frontmatter", () => {
    const html = renderDeckBody(deck, { current: 1 });

    expect(html).toContain('<h1 class="title-heading">Web Slide でつくる発表資料</h1>');
    expect(html).toContain('<p class="title-description">MDX で書くスライドアプリのデモ</p>');
    expect(html).toContain('<p class="title-author">Hagata</p>');
    expect(html).toContain(
      '<p class="title-meta">Conference Name in Kyoto / November 25, 2026</p>',
    );
    expect(html).not.toContain("title-image");
  });

  test("moves the first figure into the aside of a right layout page", () => {
    const html = renderDeckBody(deck, { current: 4 });

    expect(html).toContain('class="slide right active"');
    expect(html).toContain('<div class="slide-main"><h2>左に文章、右に図</h2>');
    expect(html).toContain('<div class="slide-aside"><figure><img src="/images/sample.svg"');
  });

  test("renders annotations, arrows and code blocks", () => {
    const html = renderDeckBody(deck, { current: 2 });

    expect(html).toContain('<p class="note">');
    expect(html).toContain("<strong>太字</strong>");
    expect(html).toContain('<span class="arrow">');
    expect(html).toContain('<svg class="arrow-icon"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toContain('stroke-linejoin="round"');
    expect(html).toContain('<span class="arrow-text">→</span>');
    expect(renderDeckBody(deck, { current: 6 })).toContain('class="code-block" data-lang="ts"');
  });

  test("renders the Arrow component with a decorative svg and accessible fallback text", () => {
    const html = String(<Arrow />);

    expect(html).toContain('<span class="arrow">');
    expect(html).toContain(
      '<svg class="arrow-icon" viewBox="0 0 28 18" aria-hidden="true" focusable="false">',
    );
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toContain('stroke-linejoin="round"');
    expect(html).toContain('<span class="arrow-text">→</span>');
  });

  test("escapes html in the deck source", () => {
    const content = () => <p>{"<script>alert(1)</script>"}</p>;
    const html = renderDeckBody(
      {
        Content: content,
        frontmatter: { title: "Deck", description: "", slide: true, theme: "dark", telop: false },
        slides: [{ page: 1, layout: "default", notes: "" }],
      },
      { current: 1 },
    );

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
