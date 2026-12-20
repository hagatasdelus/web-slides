import type { Child } from "hono/jsx";
import { describe, expect, test } from "vitest";

import { Slide } from "../../app/components/slide.tsx";
import { renderDeckBody } from "../../app/lib/render-deck.ts";
import type { Frontmatter } from "../../app/lib/schema.ts";

const fullFrontmatter: Frontmatter = {
  title: "Example Talk",
  description: "サンプルの説明",
  slide: true,
  theme: "dark",
  telop: false,
  author: "Example Author",
  date: "2026-10-11",
  conference: "Conference Name",
  image: "/images/sample.svg",
};

const renderTitle = (frontmatter: Frontmatter, body: () => Child = () => <p>本文は表示しない</p>) =>
  renderDeckBody(
    {
      frontmatter,
      slides: [{ page: 1, layout: "title", notes: "" }],
      Content: () => <Slide page="1">{body()}</Slide>,
    },
    { current: 1 },
  );

describe("the title layout", () => {
  test("renders the title, description, author, conference and date from frontmatter", () => {
    const html = renderTitle(fullFrontmatter);

    expect(html).toContain('<h1 class="title-heading">Example Talk</h1>');
    expect(html).toContain('<p class="title-description">サンプルの説明</p>');
    expect(html).toContain('<p class="title-author">Example Author</p>');
    expect(html).toContain('<p class="title-meta">Conference Name / October 11, 2026</p>');
  });

  test("shows the optional image from frontmatter", () => {
    const html = renderTitle(fullFrontmatter);

    expect(html).toContain('class="title-image"');
    expect(html).toContain('src="/images/sample.svg"');
  });

  test("does not render the page body", () => {
    const html = renderTitle(fullFrontmatter, () => <p>本文は表示しない</p>);

    expect(html).not.toContain("本文は表示しない");
  });

  test("omits optional fields that are not set", () => {
    const html = renderTitle({
      ...fullFrontmatter,
      description: "",
      author: undefined,
      conference: undefined,
      image: undefined,
    });

    expect(html).not.toContain("title-description");
    expect(html).not.toContain("title-author");
    expect(html).not.toContain("title-image");
    expect(html).toContain('<p class="title-meta">October 11, 2026</p>');
  });

  test("places the author directly after the title when there is no description", () => {
    for (const description of ["", undefined]) {
      const html = renderTitle({ ...fullFrontmatter, description } as Frontmatter);

      expect(html).not.toContain("title-description");
      expect(html).toContain('</h1><p class="title-author">Example Author</p>');
    }
  });

  test("omits the conference and date line when neither is set", () => {
    const html = renderTitle({ ...fullFrontmatter, conference: undefined, date: undefined });

    expect(html).not.toContain("title-meta");
  });

  test("keeps a date that is not in yyyy-mm-dd form as written", () => {
    const html = renderTitle({ ...fullFrontmatter, date: "October 11, 2026" });

    expect(html).toContain('<p class="title-meta">Conference Name / October 11, 2026</p>');
  });

  test("keeps the conference alone when there is no date", () => {
    const html = renderTitle({ ...fullFrontmatter, date: undefined });

    expect(html).toContain('<p class="title-meta">Conference Name</p>');
  });
});
