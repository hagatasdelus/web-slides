import { HelpDialog } from "../components/help-dialog.tsx";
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
        <footer class="notes-footer">
          <span class="notes-counter" data-counter>
            {page} / {total}
          </span>
          <time class="notes-timer" data-timer>
            00:00
          </time>
          <div class="notes-actions" role="group" aria-label="ノート操作">
            <button
              type="button"
              class="notes-action"
              data-notes-action="previous"
              aria-label="前のページ"
              disabled={page === 1}
            >
              前
            </button>
            <button
              type="button"
              class="notes-action"
              data-notes-action="telop"
              aria-label="テロップの表示切替"
            >
              テロップ
            </button>
            <button
              type="button"
              class="notes-action"
              data-notes-action="speech"
              aria-label="読み上げの開始と停止"
            >
              読み上げ
            </button>
            <button
              type="button"
              class="notes-action"
              data-notes-action="next"
              aria-label="次のページ"
              disabled={!hasNext}
            >
              次
            </button>
          </div>
        </footer>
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
            <div
              class="deck notes-preview notes-preview-next"
              data-deck={entry.slug}
              data-current={page + 1}
              data-total={total}
              data-mode="preview"
              dangerouslySetInnerHTML={{ __html: nextPreview }}
            />
            <button
              type="button"
              class="notes-next-tap"
              data-notes-next-preview
              aria-label="次のスライドへ"
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
