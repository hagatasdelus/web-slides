import {
  NOTES_CONTROLS,
  isNotesControlDisabled,
  type NotesControlAction,
} from "../lib/notes-controls.ts";

export function NotesFooter({ page, total }: { page: number; total: number }) {
  return (
    <footer class="notes-footer">
      <span class="notes-counter" data-counter>
        {page} / {total}
      </span>
      <time class="notes-timer" data-timer>
        00:00
      </time>
      <div class="notes-actions" role="group" aria-label="ノート操作">
        {NOTES_CONTROLS.map((control) => (
          <button
            type="button"
            class="notes-action"
            data-notes-action={control.action}
            data-notes-group={control.group}
            data-notes-emphasis={control.emphasis}
            aria-label={control.ariaLabel}
            disabled={isNotesControlDisabled(control.action, page, total)}
          >
            <NotesActionIcon action={control.action} />
            <span class="notes-action-label">{control.label}</span>
          </button>
        ))}
      </div>
    </footer>
  );
}

export function NotesNextTapOverlay() {
  return (
    <button
      type="button"
      class="notes-next-tap"
      data-notes-next-preview
      aria-label="次のスライドへ"
    >
      <span class="notes-next-cue" aria-hidden="true">
        <span class="notes-next-cue-text">次へ</span>
        <svg
          class="notes-next-cue-icon"
          viewBox="0 0 16 16"
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M3.5 8h9" />
          <path d="M8.5 4l4 4-4 4" />
        </svg>
      </span>
    </button>
  );
}

function NotesActionIcon({ action }: { action: NotesControlAction }) {
  return (
    <svg
      class="notes-action-icon"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {glyphFor(action)}
    </svg>
  );
}

function glyphFor(action: NotesControlAction) {
  switch (action) {
    case "telop":
      return (
        <>
          <rect x="2" y="3" width="12" height="10" rx="2" />
          <path d="M4.75 9.75h3.5" />
          <path d="M10 9.75h1.25" />
          <path d="M4.75 7.25h1.5" />
          <path d="M8 7.25h3.25" />
        </>
      );
    case "speech":
      return (
        <>
          <path d="M2.5 6.25h2.25L8 3.5v9l-3.25-2.75H2.5z" />
          <path d="M10.5 5.75a3.2 3.2 0 0 1 0 4.5" />
          <path d="M12.5 4a5.7 5.7 0 0 1 0 8" />
        </>
      );
    case "previous":
      return <path d="M9.75 3.5 5.25 8l4.5 4.5" />;
    case "next":
      return <path d="M6.25 3.5 10.75 8l-4.5 4.5" />;
  }
}
