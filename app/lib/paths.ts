export const RESERVED_SLUGS = [
  "index",
  "__current-slide",
  "notes",
  "ogp",
  "static",
  "images",
  "fonts",
  "telop",
  "audio",
  "assets",
  "404",
] as const;

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

const PAGE_PARAM = /^[1-9][0-9]*$/;

export function slugFromFile(file: string): string {
  const name = file.split("/").pop() ?? "";
  return name.replace(/\.mdx$/, "");
}

export function validateSlug(slug: string): string | undefined {
  if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
    return `slug "${slug}" is reserved`;
  }
  if (!SLUG_PATTERN.test(slug)) {
    return `slug "${slug}" must match ${SLUG_PATTERN.source}`;
  }
  return undefined;
}

export function parsePageParam(value: string): number | undefined {
  if (!PAGE_PARAM.test(value)) {
    return undefined;
  }
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : undefined;
}

export const deckUrl = (slug: string): string => `/${slug}/`;

export const pageUrl = (slug: string, page: number): string => `/${slug}/${page}/`;

export const notesUrl = (slug: string, page: number): string => `/${slug}/notes/${page}/`;
