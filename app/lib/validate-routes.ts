import { frontmatterOf, parseDeck, slideMetaOf } from "./parse-deck.ts";
import { slugFromFile, validateSlug } from "./paths.ts";
import { parseFrontmatter, type Frontmatter } from "./schema.ts";
import type { SlideMeta } from "./slide-meta.ts";

export type RouteInspection = {
  file: string;
  slug: string;
  error?: string;
  frontmatter?: Frontmatter;
  slides?: SlideMeta[];
};

export function inspectRoute(file: string, source: string): RouteInspection {
  const slug = slugFromFile(file);

  try {
    const frontmatter = parseFrontmatter(frontmatterOf(source), slug);
    if (!frontmatter.ok) {
      return { file, slug, error: `${file}: ${frontmatter.error}` };
    }
    if (!frontmatter.frontmatter.slide) {
      return { file, slug, frontmatter: frontmatter.frontmatter, slides: [] };
    }

    const parsed = parseDeck(source);
    return { file, slug, frontmatter: frontmatter.frontmatter, slides: slideMetaOf(parsed.pages) };
  } catch (error) {
    return {
      file,
      slug,
      error: `${file}: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export function formatRouteErrors(errors: Map<string, string>): string {
  return [...errors.entries()].map(([slug, message]) => `- ${slug}: ${message}`).join("\n");
}

const isDeck = (inspection: RouteInspection) =>
  inspection.error === undefined && inspection.frontmatter?.slide === true;

export function routeErrors(inspections: RouteInspection[]): Map<string, string> {
  const errors = new Map<string, string>();
  const decks = inspections.filter(isDeck);

  for (const inspection of inspections) {
    if (inspection.error !== undefined) {
      errors.set(inspection.slug, inspection.error);
      continue;
    }
    const slugError =
      inspection.slug === "index" && !isDeck(inspection)
        ? undefined
        : validateSlug(inspection.slug);
    if (slugError !== undefined) {
      errors.set(inspection.slug, `${inspection.file}: ${slugError}`);
      continue;
    }

    if (!isDeck(inspection)) {
      continue;
    }

    const duplicates = decks.filter(
      (other) => other.slug.toLowerCase() === inspection.slug.toLowerCase(),
    );
    if (duplicates.length > 1) {
      errors.set(
        inspection.slug,
        `${inspection.file}: duplicate deck slug "${inspection.slug}" in ${duplicates.map((other) => other.file).join(", ")}`,
      );
    }
  }

  return errors;
}

export function validateRouteSources(sources: Record<string, string>): void {
  const files = Object.keys(sources).sort((left, right) => left.localeCompare(right));
  const errors = routeErrors(files.map((file) => inspectRoute(file, sources[file] ?? "")));

  if (errors.size > 0) {
    throw new Error(`invalid decks:\n${formatRouteErrors(errors)}`);
  }
}
