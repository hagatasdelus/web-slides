export type Help = {
  isOpen(): boolean;
  toggle(): void;
  close(): void;
};

export function mountHelp(dialog: HTMLDialogElement | null): Help {
  const isOpen = (): boolean => dialog !== null && dialog.open && dialog.matches(":modal");

  return {
    isOpen,
    toggle() {
      if (dialog === null) {
        return;
      }
      if (isOpen()) {
        dialog.close();
        return;
      }
      dialog.showModal();
      dialog.focus();
    },
    close() {
      if (isOpen()) {
        dialog?.close();
      }
    },
  };
}
