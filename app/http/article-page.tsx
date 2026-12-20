import type { Child } from "hono/jsx";

import type { DeckRegistry, PageEntry } from "../lib/decks.ts";
import { createArticleComponents } from "../components/mdx.ts";
import { Shell } from "../components/shell.tsx";

export function renderArticlePage(page: PageEntry, registry: DeckRegistry): string {
  const document = (
    <Shell
      title={page.frontmatter.title}
      description={page.frontmatter.description}
      theme={page.frontmatter.theme}
    >
      <main class="index">
        <article class="article-body">
          {page.Content({ components: createArticleComponents(registry) }) as Child}
        </article>
      </main>
    </Shell>
  );

  return `<!DOCTYPE html>${String(document)}`;
}
