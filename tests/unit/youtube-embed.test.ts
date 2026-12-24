import { describe, expect, test } from "vitest";

import { loadDecks, type RouteModule } from "../../app/lib/decks.ts";
import { renderDeckPreviews } from "../../app/lib/render-deck.ts";

const modules = import.meta.glob("/tests/fixtures/youtube-deck.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;
const deck = loadDecks(modules).decks.find((entry) => entry.slug === "youtube-deck");

if (deck === undefined) {
  throw new Error("the youtube fixture deck is missing");
}

const previews = renderDeckPreviews(deck);
const page = (number: number) => previews[number - 1] ?? "";
const iframeOf = (html: string) => html.match(/<iframe\b[^>]*>/)?.[0] ?? "";

describe("YouTube embeds in a slide", () => {
  test("removes the fixed size so the slide can size the player", () => {
    const iframe = iframeOf(page(1));

    expect(iframe).toContain('src="https://www.youtube.com/embed/0WMQPU_L5C8?si=CRdpJE0Uxty4R9FB"');
    expect(iframe).not.toMatch(/\swidth=/);
    expect(iframe).not.toMatch(/\sheight=/);
  });

  test("loads the player lazily", () => {
    expect(iframeOf(page(1))).toContain('loading="lazy"');
    expect(iframeOf(page(2))).toContain('loading="lazy"');
  });

  test("keeps the player attributes the author chose", () => {
    const iframe = iframeOf(page(1));

    expect(iframe).toContain('title="YouTube video player"');
    expect(iframe).toContain(
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"',
    );
    expect(iframe).toContain('referrerpolicy="strict-origin-when-cross-origin"');
    expect(iframe).toContain("allowfullscreen");
  });

  test("treats youtube-nocookie players the same way", () => {
    const iframe = iframeOf(page(2));

    expect(iframe).toContain('src="https://www.youtube-nocookie.com/embed/vfOgcm3o594"');
    expect(iframe).not.toMatch(/\swidth=/);
    expect(iframe).not.toMatch(/\sheight=/);
  });

  test("leaves iframes that are not YouTube players alone", () => {
    const iframe = iframeOf(page(3));

    expect(iframe).toContain('width="300"');
    expect(iframe).toContain('height="150"');
    expect(iframe).not.toContain('loading="lazy"');
  });

  test("accepts protocol-relative YouTube sources", () => {
    const iframe = iframeOf(page(4));

    expect(iframe).toContain('src="//www.youtube.com/embed/0WMQPU_L5C8"');
    expect(iframe).not.toMatch(/\swidth=/);
    expect(iframe).not.toMatch(/\sheight=/);
    expect(iframe).toContain('loading="lazy"');
  });

  test("accepts literal string expressions as the YouTube source", () => {
    for (const [pageNumber, src] of [
      [5, "https://www.youtube.com/embed/0WMQPU_L5C8"],
      [6, "https://www.youtube.com/embed/vfOgcm3o594"],
    ] as const) {
      const iframe = iframeOf(page(pageNumber));

      expect(iframe).toContain(`src="${src}"`);
      expect(iframe).not.toMatch(/\swidth=/);
      expect(iframe).not.toMatch(/\sheight=/);
      expect(iframe).toContain('loading="lazy"');
    }
  });

  test("does not touch an iframe whose src is overridden by a later spread", () => {
    const iframe = iframeOf(page(7));

    expect(iframe).toContain('src="https://example.com/embed/1"');
    expect(iframe).toContain('width="560"');
    expect(iframe).toContain('height="315"');
    expect(iframe).not.toContain('loading="lazy"');
  });
});
