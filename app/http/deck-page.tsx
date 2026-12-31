import { HelpDialog } from "../components/help-dialog.tsx";
import {
  MobileActions,
  PresentationHud,
  PresentationProgress,
} from "../components/presentation-chrome.tsx";
import { Shell } from "../components/shell.tsx";
import type { DeckEntry } from "../lib/decks.ts";
import { renderDeckBody } from "../lib/render-deck.ts";

export type DeckPageOptions = { static?: boolean };

export function renderDeckPage(
  entry: DeckEntry,
  page: number,
  { static: staticMode = false }: DeckPageOptions = {},
): string {
  const total = entry.slides.length;

  const document = (
    <Shell
      title={`${entry.frontmatter.title} | ${page} / ${total}`}
      description={entry.frontmatter.description}
      theme={entry.frontmatter.theme}
      telop={entry.frontmatter.telop}
      staticMode={staticMode}
    >
      <main class="stage">
        <div
          class="deck"
          data-deck={entry.slug}
          data-page={page}
          data-total={total}
          data-mode="audience"
          dangerouslySetInnerHTML={{ __html: renderDeckBody(entry, { current: page }) }}
        />
        <div class="telop" data-telop hidden>
          <p class="telop-line" data-telop-line />
        </div>
        <PresentationHud entry={entry} page={page} />
        <PresentationProgress entry={entry} page={page} />
        <button
          class="vertical-toggle"
          data-vertical-toggle
          type="button"
          aria-label="Scroll から Slide に切り替える"
        >
          Scroll
        </button>
        <MobileActions telop={entry.frontmatter.telop} />
        <HelpDialog />
      </main>
    </Shell>
  );

  return `<!DOCTYPE html>${String(document)}`;
}
