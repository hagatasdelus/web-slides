import { describe, expect, test } from "vitest";

import { Figure } from "../../app/components/figure.tsx";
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

describe("an image in a slide", () => {
  test("turns the markdown title into a figcaption", () => {
    const html = renderDeckBody(deck, { current: 4 });

    expect(html).toContain(
      "<figcaption><span>キャプションは figcaption になる</span></figcaption>",
    );
  });

  test("keeps the alt text on the image", () => {
    expect(renderDeckBody(deck, { current: 4 })).toContain('alt="図の例"');
  });

  test("leaves out the figcaption when there is no title", () => {
    const html = String(<Figure src="/images/sample.svg" alt="代替テキスト" />);

    expect(html).not.toContain("<figcaption>");
    expect(html).toContain('alt="代替テキスト"');
  });

  test("keeps an empty alt attribute for a decorative image", () => {
    expect(String(<Figure src="/images/sample.svg" />)).toContain('alt=""');
  });

  test("treats an empty title as no caption", () => {
    expect(String(<Figure src="/images/sample.svg" caption="" />)).not.toContain("<figcaption>");
  });

  test("keeps an image on a slide that has speaker notes", () => {
    const content = () => (
      <>
        <Figure src="/images/naname.jpeg" alt="ななめ" />
        <Figure src="/images/ougon.jpeg" alt="おうごん" />
      </>
    );
    const html = renderDeckBody(
      {
        Content: content,
        frontmatter: { title: "Deck", description: "", slide: true, theme: "dark", telop: false },
        slides: [{ page: 1, layout: "default", notes: "ノート" }],
      },
      { current: 1 },
    );

    expect(html).toContain('src="/images/naname.jpeg"');
    expect(html).toContain('src="/images/ougon.jpeg"');
  });
});
