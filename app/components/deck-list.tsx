import type { DeckEntry } from "../lib/decks.ts";
import { deckUrl } from "../lib/paths.ts";

export function DeckList({ decks }: { decks: DeckEntry[] }) {
  return (
    <ul class="deck-list">
      {decks.map((deck) => (
        <li class="deck-list-item">
          <a class="deck-list-link" href={deckUrl(deck.slug)}>
            <span class="deck-list-title">{deck.frontmatter.title}</span>
            <span class="deck-list-meta">
              {deck.slides.length} 枚
              {deck.frontmatter.date === undefined ? "" : ` / ${deck.frontmatter.date}`}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
