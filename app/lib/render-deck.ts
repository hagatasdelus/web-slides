import { mdxComponents } from "../components/mdx.ts";
import type { MdxContent } from "./decks.ts";
import type { Frontmatter } from "./schema.ts";
import { runInRenderScope, type SlideRenderMode } from "./render-scope.ts";
import type { SlideMeta } from "./slide-meta.ts";

export type DeckSource = {
  Content: MdxContent;
  slides: SlideMeta[];
  frontmatter: Frontmatter;
};

export type DeckRenderOptions = {
  current: number;
  mode?: SlideRenderMode;
  only?: number[];
};

export function renderDeckPreviews(source: DeckSource): string[] {
  const html = runInRenderScope(
    // Preview slides are active regardless of current, so this only satisfies the scope.
    { mode: "preview", current: 1, slides: source.slides, frontmatter: source.frontmatter },
    () => String(source.Content({ components: mdxComponents })),
  );
  const openings = [...html.matchAll(/<section class="slide[^"]*"[^>]*\bdata-page="(\d+)"[^>]*>/g)];
  const previews = source.slides.map(() => "");

  openings.forEach((opening, index) => {
    const page = Number(opening[1]);
    if (page < 1 || page > previews.length) {
      return;
    }
    const end = openings[index + 1]?.index ?? html.length;
    previews[page - 1] = html.slice(opening.index, end);
  });

  return previews;
}

export function renderDeckBody(source: DeckSource, options: DeckRenderOptions): string {
  const { current, mode = "audience", only } = options;

  return runInRenderScope(
    { mode, current, slides: source.slides, frontmatter: source.frontmatter, only },
    () => String(source.Content({ components: mdxComponents })),
  );
}
