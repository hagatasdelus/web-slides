import { describe, expect, test } from "vitest";

import { Slide } from "../../app/components/slide.tsx";
import type { DeckEntry } from "../../app/lib/decks.ts";
import { renderNotesPage } from "../../app/http/notes-page.tsx";

describe("notes page rendering", () => {
  test("evaluates the deck content once for a ten page deck", () => {
    let calls = 0;
    const slides = Array.from({ length: 10 }, (_, index) => ({
      page: index + 1,
      layout: "default" as const,
      notes: `note ${index + 1}`,
    }));
    const entry: DeckEntry = {
      slug: "fake",
      frontmatter: {
        title: "Fake",
        description: "",
        slide: true,
        theme: "dark",
        telop: false,
      },
      slides,
      Content: () => {
        calls += 1;
        return (
          <>
            {slides.map((slide) => (
              <Slide page={String(slide.page)}>Slide {slide.page}</Slide>
            ))}
          </>
        );
      },
    };

    const html = renderNotesPage(entry, 4);

    expect(calls).toBe(1);
    expect(html).toContain("Slide 10");
    expect(html).toContain("note 1");
  });
});
