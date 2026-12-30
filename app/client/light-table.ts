export type LightTableOptions = {
  slides: HTMLElement[];
  background: HTMLElement;
  container?: HTMLElement;
  current(): number;
  onJump(page: number): void;
  onOpen?(): void;
  onChange?(open: boolean): void;
};

export type LightTable = {
  isOpen(): boolean;
  contains(target: EventTarget | null): boolean;
  sync(): void;
  open(): void;
  close(): void;
  toggle(): void;
};

export function createLightTable({
  slides,
  background,
  container,
  current,
  onJump,
  onOpen,
  onChange,
}: LightTableOptions): LightTable {
  let overlay: HTMLElement | undefined;
  let previousFocus: HTMLElement | undefined;

  const close = () => {
    if (overlay === undefined) {
      return;
    }
    overlay.remove();
    overlay = undefined;
    background.inert = false;
    onChange?.(false);
    previousFocus?.focus();
  };

  const markCurrent = () => {
    if (overlay === undefined) {
      return;
    }

    for (const cell of overlay.querySelectorAll<HTMLElement>(".light-table-cell")) {
      if (Number(cell.dataset.page) === current()) {
        cell.dataset.current = "true";
        continue;
      }

      delete cell.dataset.current;
    }
  };

  const open = () => {
    if (overlay !== undefined) {
      return;
    }

    onOpen?.();
    previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    overlay = document.createElement("div");
    overlay.className = "light-table";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "ライトテーブル");

    const grid = document.createElement("div");
    grid.className = "light-table-grid";

    for (const slide of slides) {
      const page = Number(slide.dataset.page);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "light-table-cell";
      cell.dataset.page = String(page);
      cell.setAttribute("aria-label", `${page} ページ目`);

      const frame = document.createElement("div");
      frame.className = "light-table-frame";
      frame.inert = true;
      const clone = slide.cloneNode(true) as HTMLElement;
      clone.classList.remove("active");
      for (const media of clone.querySelectorAll("iframe, audio, video")) {
        media.remove();
      }
      frame.append(clone);
      cell.append(frame);
      cell.addEventListener("click", () => {
        onJump(page);
        close();
      });
      grid.append(cell);
    }

    overlay.append(grid);
    markCurrent();
    overlay.addEventListener("keydown", keepFocusInside);
    (container ?? document.body).append(overlay);
    background.inert = true;
    onChange?.(true);
    const target =
      grid.querySelector<HTMLElement>('[data-current="true"]') ??
      grid.querySelector<HTMLElement>("button");
    target?.focus();
  };

  const keepFocusInside = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || overlay === undefined) {
      return;
    }

    const cells = [...overlay.querySelectorAll<HTMLElement>("button")];
    const first = cells[0];
    const last = cells[cells.length - 1];
    if (first === undefined || last === undefined) {
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay !== undefined) {
      event.preventDefault();
      close();
    }
  });

  return {
    isOpen: () => overlay !== undefined,
    contains: (target) =>
      overlay !== undefined && target instanceof Node && overlay.contains(target),
    sync: markCurrent,
    open,
    close,
    toggle() {
      if (overlay === undefined) {
        open();
        return;
      }
      close();
    },
  };
}
