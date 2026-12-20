import { SOURCE_EXPORT } from "../remark-slides.ts";
import type { Frontmatter } from "./schema.ts";
import type { SlideMeta } from "./slide-meta.ts";
import { formatRouteErrors, inspectRoute, routeErrors } from "./validate-routes.ts";

export type MdxContent = (props: { components?: Record<string, unknown> }) => unknown;

export type DeckEntry = {
  slug: string;
  frontmatter: Frontmatter;
  slides: SlideMeta[];
  Content: MdxContent;
};

export type PageEntry = {
  slug: string;
  frontmatter: Frontmatter;
  Content: MdxContent;
};

export type DeckRegistry = {
  decks: DeckEntry[];
  pages: PageEntry[];
  errors: Map<string, string>;
};

type Candidate = {
  slug: string;
  file: string;
  frontmatter: Frontmatter;
  slides: SlideMeta[];
  Content: MdxContent;
};

export type RouteModule = {
  default: MdxContent;
  [SOURCE_EXPORT]: string;
};

const routeModules = import.meta.glob("/app/routes/*.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;

export function loadDecks(modules: Record<string, RouteModule> = routeModules): DeckRegistry {
  const decks: DeckEntry[] = [];
  const pages: PageEntry[] = [];
  const candidates: Candidate[] = [];
  const inspections: ReturnType<typeof inspectRoute>[] = [];

  for (const [file, module] of Object.entries(modules).sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    const inspection = inspectRoute(file, String(module[SOURCE_EXPORT]));
    inspections.push(inspection);

    if (inspection.error !== undefined || inspection.frontmatter === undefined) {
      continue;
    }

    if (inspection.frontmatter.slide) {
      candidates.push({
        slug: inspection.slug,
        file,
        frontmatter: inspection.frontmatter,
        slides: inspection.slides ?? [],
        Content: module.default,
      });
      continue;
    }

    pages.push({
      slug: inspection.slug,
      frontmatter: inspection.frontmatter,
      Content: module.default,
    });
  }

  const errors = routeErrors(inspections);

  for (const candidate of candidates) {
    if (errors.has(candidate.slug)) {
      continue;
    }
    decks.push({
      slug: candidate.slug,
      frontmatter: candidate.frontmatter,
      slides: candidate.slides,
      Content: candidate.Content,
    });
  }

  decks.sort((left, right) => left.slug.localeCompare(right.slug));

  return { decks, pages: pages.filter((page) => !errors.has(page.slug)), errors };
}

export function formatDeckErrors(registry: DeckRegistry): string {
  return formatRouteErrors(registry.errors);
}

export function assertDecksValid(registry: DeckRegistry): void {
  if (registry.errors.size === 0) {
    return;
  }
  throw new Error(`invalid decks:\n${formatDeckErrors(registry)}`);
}
