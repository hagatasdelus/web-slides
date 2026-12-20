export type StaticDeck = { slug: string; total: number };

export const MISSING_ROUTE = "/_missing_";

export function staticRoutes(decks: StaticDeck[]): string[] {
  return [
    "/",
    ...decks.flatMap((deck) => [
      `/${deck.slug}/`,
      ...Array.from({ length: deck.total }, (_, index) => `/${deck.slug}/${index + 1}/`),
    ]),
    MISSING_ROUTE,
  ];
}

export function outputPath(route: string): string {
  if (route === MISSING_ROUTE) {
    return "404.html";
  }

  const trimmed = route.replace(/^\/|\/$/g, "");

  return trimmed === "" ? "index.html" : `${trimmed}/index.html`;
}
