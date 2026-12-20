import type { Child } from "hono/jsx";

import { Shell } from "../components/shell.tsx";
import type { DeckRegistry } from "../lib/decks.ts";
import { deckUrl } from "../lib/paths.ts";

export function renderNotFoundPage(registry: DeckRegistry): string {
  return renderMessagePage(
    "ページが見つかりません",
    "指定されたページは存在しません。",
    <a class="notice-link" href="/">
      トップへ戻る
    </a>,
    registry.decks.map((deck) => ({ slug: deck.slug, title: deck.frontmatter.title })),
  );
}

export function renderErrorPage(message: string): string {
  return renderMessagePage(
    "スライドを読み込めませんでした",
    "スライドの読み込みに失敗しました。",
    <pre class="notice-message">{message}</pre>,
    [],
  );
}

function renderMessagePage(
  title: string,
  description: string,
  body: Child,
  decks: { slug: string; title: string }[],
): string {
  const document = (
    <Shell title={title} description={description}>
      <main class="notice">
        <h1>{title}</h1>
        {body}
        {decks.length === 0 ? (
          <></>
        ) : (
          <ul class="deck-list">
            {decks.map((deck) => (
              <li class="deck-list-item">
                <a class="deck-list-link" href={deckUrl(deck.slug)}>
                  {deck.title}
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </Shell>
  );

  return `<!DOCTYPE html>${String(document)}`;
}
