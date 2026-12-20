import { describe, expect, test } from "vitest";

import { createApp } from "../../app/server.tsx";
import { createArticleComponents } from "../../app/components/mdx.ts";
import type { DeckRegistry, MdxContent } from "../../app/lib/decks.ts";

const deck = {
  slug: "demo",
  frontmatter: {
    title: "デモ",
    description: "説明",
    slide: true as const,
    theme: "dark" as const,
    telop: false,
  },
  slides: [{ page: 1, layout: "title" as const, notes: "" }],
  Content: (() => undefined) as MdxContent,
};

const withDeckList: MdxContent = ({ components }) => {
  const DeckList = components?.DeckList as () => unknown;
  return DeckList();
};

const registry: DeckRegistry = {
  decks: [deck],
  pages: [
    {
      slug: "index",
      frontmatter: {
        title: "Slides",
        description: "一覧",
        slide: false,
        theme: "dark",
        telop: false,
      },
      Content: withDeckList,
    },
    {
      slug: "about",
      frontmatter: {
        title: "このサイトについて",
        description: "使い方",
        slide: false,
        theme: "dark",
        telop: false,
      },
      Content: () => "本文テキスト",
    },
  ],
  errors: new Map(),
};

const app = createApp(registry, false);

describe("a page that is not a deck", () => {
  test("renders as an article with its own slug", async () => {
    const response = await app.request("/about/");

    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("本文テキスト");
    expect(html).toContain("<article");
    expect(html).toContain("このサイトについて");
    expect(html).toContain('name="description" content="使い方"');
    expect(html).not.toContain('class="deck"');
  });

  test("does not answer page numbers", async () => {
    expect((await app.request("/about/2/")).status).toBe(404);
    expect((await app.request("/demo/1/")).status).toBe(200);
  });

  test("offers the deck list to the page body", async () => {
    const response = await app.request("/");

    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('class="deck-list"');
    expect(html).toContain("デモ");
  });

  test("the deck list component lists the decks and skips the pages", () => {
    const components = createArticleComponents(registry);
    const DeckList = components.DeckList as () => unknown;

    const html = String(DeckList());

    expect(html).toContain('href="/demo/"');
    expect(html).toContain("デモ");
    expect(html).not.toContain("このサイトについて");
  });
});
