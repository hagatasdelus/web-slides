import { describe, expect, test } from "vitest";

import { parseFrontmatter } from "../../app/lib/schema.ts";

describe("frontmatter schema", () => {
  test("applies defaults for a deck", () => {
    const result = parseFrontmatter({ title: "Deck", slide: true }, "deck");

    expect(result).toEqual({
      ok: true,
      frontmatter: { title: "Deck", description: "", slide: true, theme: "dark", telop: false },
    });
  });

  test("treats a file without frontmatter as a plain page", () => {
    const result = parseFrontmatter(undefined, "about");

    expect(result.ok && result.frontmatter.slide).toBe(false);
    expect(result.ok && result.frontmatter.title).toBe("about");
  });

  test("rejects unknown keys and names them", () => {
    const result = parseFrontmatter({ title: "Deck", slide: true, subtitle: "x" }, "deck");

    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain("subtitle");
  });

  test("requires a title when frontmatter exists", () => {
    const result = parseFrontmatter({ slide: true }, "deck");

    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain("title");
  });

  test("rejects a theme outside dark and light", () => {
    const result = parseFrontmatter({ title: "Deck", slide: true, theme: "blue" }, "deck");

    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain("blue");
  });

  test("accepts optional conference and image", () => {
    const result = parseFrontmatter(
      {
        title: "Deck",
        slide: true,
        conference: "Conference Name",
        image: "/images/sample.svg",
      },
      "deck",
    );

    expect(result.ok && result.frontmatter.conference).toBe("Conference Name");
    expect(result.ok && result.frontmatter.image).toBe("/images/sample.svg");
  });

  test("lists conference and image among the allowed frontmatter keys", () => {
    const result = parseFrontmatter({ title: "Deck", slide: true, subtitle: "x" }, "deck");

    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain(
      "allowed keys are title, description, slide, theme, telop, author, date, conference, image",
    );
  });

  test("normalises a yaml date to an iso date string", () => {
    const result = parseFrontmatter(
      { title: "Deck", slide: true, date: new Date("2026-11-25T00:00:00Z") },
      "deck",
    );

    expect(result.ok && result.frontmatter.date).toBe("2026-11-25");
  });
});

describe("frontmatter that is present but empty", () => {
  test("rejects an explicit null instead of falling back to the file name", () => {
    const result = parseFrontmatter(null, "deck");

    expect(result.ok).toBe(false);
  });

  test("falls back to the file name when the file has no frontmatter", () => {
    const result = parseFrontmatter(undefined, "deck");

    expect(result.ok && result.frontmatter.title).toBe("deck");
  });
});
