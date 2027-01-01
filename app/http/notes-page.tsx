import { HelpDialog } from "../components/help-dialog.tsx";
import { NotesFooter, NotesNextTapOverlay } from "../components/notes-controls.tsx";
import { Shell } from "../components/shell.tsx";
import type { DeckEntry } from "../lib/decks.ts";
import { renderNotes } from "../lib/notes.ts";
import { renderDeckPreviews } from "../lib/render-deck.ts";

export function renderNotesPage(entry: DeckEntry, page: number): string {
  const total = entry.slides.length;
  const meta = entry.slides[page - 1];

  if (meta === undefined) {
    throw new Error(`page ${page} is out of range for deck ${entry.slug}`);
  }

  const hasNext = entry.slides[page] !== undefined;
  const previews = renderDeckPreviews(entry);

  const document = (
    <Shell
      title={`${entry.frontmatter.title} ノート | ${page} / ${total}`}
      theme={entry.frontmatter.theme}
      telop={entry.frontmatter.telop}
    >
      <main
        class="notes"
        data-deck={entry.slug}
        data-page={page}
        data-total={total}
        data-has-next={String(hasNext)}
      >
        {entry.slides.map((slide, index) => (
          <NotesGroup
            entry={entry}
            page={index + 1}
            current={index + 1 === page}
            preview={previews[index] ?? ""}
            nextPreview={previews[index + 1] ?? ""}
          />
        ))}
        <NotesFooter page={page} total={total} telop={entry.frontmatter.telop} />
      </main>
      <HelpDialog screen="notes" />
    </Shell>
  );

  return `<!DOCTYPE html>${String(document)}`;
}

function NotesGroup({
  entry,
  page,
  current,
  preview,
  nextPreview,
}: {
  entry: DeckEntry;
  page: number;
  current: boolean;
  preview: string;
  nextPreview: string;
}) {
  const total = entry.slides.length;
  const meta = entry.slides[page - 1];
  const hasNext = entry.slides[page] !== undefined;

  return (
    <div
      class="notes-group"
      data-notes-page={page}
      data-has-next={String(hasNext)}
      hidden={!current}
    >
      <section class="notes-panel notes-notes">
        <h2 class="notes-panel-title">ノート</h2>
        <article
          class="notes-frame notes-frame-notes"
          data-notes
          dangerouslySetInnerHTML={{ __html: renderNotes(meta?.notes ?? "") }}
        />
      </section>
      <section class="notes-panel notes-current">
        <h2 class="notes-panel-title">Current</h2>
        <div class="notes-frame">
          <div
            class="deck notes-preview"
            data-deck={entry.slug}
            data-current={page}
            data-total={total}
            data-mode="preview"
            dangerouslySetInnerHTML={{ __html: preview }}
          />
        </div>
      </section>
      {hasNext ? (
        <section class="notes-panel notes-next">
          <h2 class="notes-panel-title">Next</h2>
          <div class="notes-frame">
            <div class="notes-next-stage">
              <div
                class="deck notes-preview notes-preview-next"
                data-deck={entry.slug}
                data-current={page + 1}
                data-total={total}
                data-mode="preview"
                dangerouslySetInnerHTML={{ __html: nextPreview }}
              />
              <NotesNextTapOverlay />
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
