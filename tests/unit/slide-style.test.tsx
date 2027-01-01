import { describe, expect, test } from "vitest";

import { Slide } from "../../app/components/slide.tsx";
import { renderDeckBody } from "../../app/lib/render-deck.ts";
import type { SlideMeta } from "../../app/lib/slide-meta.ts";

const render = (meta: Partial<SlideMeta>) =>
  renderDeckBody(
    {
      Content: () => <Slide page="1">本文</Slide>,
      frontmatter: { title: "Deck", description: "", slide: true, theme: "dark", telop: false },
      slides: [{ page: 1, layout: "default", notes: "", ...meta }],
    },
    { current: 1 },
  );

describe("style markers on a rendered slide", () => {
  test("passes the background and the text colour as custom properties", () => {
    const html = render({ bg: "#123456", fg: "#eeeeee" });

    expect(html).toContain("--slide-bg: #123456");
    expect(html).toContain("--slide-fg: #eeeeee");
    expect(html).toContain('data-surface="dark"');
  });

  test("marks bright custom backgrounds with a light surface for the HUD", () => {
    expect(render({ bg: "#FFFFFF", fg: "#000000" })).toContain('data-surface="light"');
    expect(render({ bg: "white" })).toContain('data-surface="light"');
  });

  test("passes the size as --slide-size", () => {
    expect(render({ size: 1.4 })).toContain("--slide-size: 1.4");
  });

  test("writes no style or surface attribute without a style marker", () => {
    const html = render({});

    expect(html).not.toContain("--slide-");
    expect(html).not.toContain("data-surface=");
  });
});

describe("layout markers on a rendered slide", () => {
  test("adds the wide class and the layout attribute", () => {
    const html = render({ layout: "wide" });

    expect(html).toContain('class="slide wide active"');
    expect(html).toContain('data-layout="wide"');
  });
});
