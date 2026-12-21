import { describe, expect, test } from "vitest";

import {
  assertDecksValid,
  formatDeckErrors,
  loadDecks,
  type RouteModule,
} from "../../app/lib/decks.ts";

const modules = import.meta.glob("/app/routes/demo.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;

describe("deck registry", () => {
  const registry = loadDecks(modules);

  test("registers mdx files that set slide true", () => {
    expect(registry.decks.map((deck) => deck.slug)).toEqual(["demo"]);
    expect(registry.decks[0]?.slides).toHaveLength(8);
  });

  test("keeps files without slide true out of the deck list", () => {
    const withPage = loadDecks({
      ...modules,
      "/app/routes/home.mdx": {
        default: () => null,
        __slideSource: "---\ntitle: home\nslide: false\n---\n\n# home\n",
      },
    });

    expect(withPage.pages.map((page) => page.slug)).toEqual(["home"]);
    expect(withPage.decks.map((deck) => deck.slug)).toEqual(["demo"]);
  });

  test("excludes a page whose slug is reserved", () => {
    const withBad = loadDecks({
      ...modules,
      "/app/routes/notes.mdx": {
        default: () => null,
        __slideSource: "---\ntitle: notes\nslide: false\n---\n\n# notes\n",
      },
    });

    expect(withBad.pages.map((page) => page.slug)).not.toContain("notes");
    expect(withBad.errors.has("notes")).toBe(true);
  });

  test("loads the demo deck without errors", () => {
    expect([...registry.errors.entries()]).toEqual([]);
    expect(() => assertDecksValid(registry)).not.toThrow();
  });

  test("reports every invalid deck when validating", () => {
    const errors = new Map([["broken", "/app/routes/broken.mdx: page 1: unknown marker ::fade::"]]);

    expect(() => assertDecksValid({ decks: [], pages: [], errors })).toThrow(/broken/);
    expect(formatDeckErrors({ decks: [], pages: [], errors })).toContain("unknown marker");
  });
});
