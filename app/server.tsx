import { Hono } from "hono";
import type { Context } from "hono";

import { renderArticlePage } from "./http/article-page.tsx";
import { renderDeckPage } from "./http/deck-page.tsx";
import { currentSlideGet, currentSlidePost } from "./http/current-slide.ts";
import { renderErrorPage, renderNotFoundPage } from "./http/not-found.tsx";
import { renderNotesPage } from "./http/notes-page.tsx";
import { assertDecksValid, loadDecks, type DeckEntry, type DeckRegistry } from "./lib/decks.ts";
import { parsePageParam } from "./lib/paths.ts";

const staticMode = import.meta.env.MODE === "static";

export function createApp(registry: DeckRegistry, staticPages = staticMode) {
  const app = new Hono({ strict: false });

  const totalPages = (deck: string): number | undefined =>
    registry.decks.find((entry) => entry.slug === deck)?.slides.length;

  const notFound = (c: Context) => c.html(renderNotFoundPage(registry), 404);

  const servePage = (c: Context, slug: string, page: number) => {
    const article = registry.pages.find((entry) => entry.slug === slug);
    if (article !== undefined && page === 1) {
      return c.html(renderArticlePage(article, registry));
    }

    const lookup = lookupDeck(c, registry);
    if (!lookup.ok) {
      return lookup.response;
    }

    if (page > lookup.entry.slides.length) {
      return notFound(c);
    }

    return c.html(renderDeckPage(lookup.entry, page, { static: staticPages }));
  };

  app.get("/__current-slide", currentSlideGet);
  app.post("/__current-slide", (c) => currentSlidePost(c, totalPages));

  app.get("/", (c) => {
    const index = registry.pages.find((page) => page.slug === "index");
    return index === undefined ? notFound(c) : c.html(renderArticlePage(index, registry));
  });

  app.get("/:deck/notes/:page", (c) => {
    const lookup = lookupDeck(c, registry);
    if (!lookup.ok) {
      return lookup.response;
    }

    const page = parsePageParam(c.req.param("page"));
    if (page === undefined || page > lookup.entry.slides.length) {
      return notFound(c);
    }

    return c.html(renderNotesPage(lookup.entry, page));
  });

  app.get("/:deck/:page", (c) => {
    const page = parsePageParam(c.req.param("page"));
    if (page === undefined) {
      return notFound(c);
    }

    return servePage(c, c.req.param("deck"), page);
  });

  app.get("/:deck", (c) => servePage(c, c.req.param("deck"), 1));

  app.notFound((c) => notFound(c));

  app.onError((error, c) => {
    console.error(error);
    return c.html(renderErrorPage(error.message), 500);
  });

  return app;
}

type DeckLookup = { ok: true; entry: DeckEntry } | { ok: false; response: Response };

function lookupDeck(c: Context, decks: DeckRegistry): DeckLookup {
  const slug = c.req.param("deck") ?? "";
  const error = decks.errors.get(slug);

  if (error !== undefined) {
    return { ok: false, response: c.html(renderErrorPage(error), 500) };
  }

  const entry = decks.decks.find((deck) => deck.slug === slug);
  if (entry === undefined) {
    return { ok: false, response: c.html(renderNotFoundPage(decks), 404) };
  }

  return { ok: true, entry };
}

const registry = loadDecks();

if (!import.meta.env.DEV) {
  assertDecksValid(registry);
}

export default createApp(registry);
