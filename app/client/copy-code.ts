const COPIED_LABEL = "コピーしました";
const SELECT_LABEL = "選択しました。コピーしてください";
const DEFAULT_LABEL = "コピー";
const RESET_MS = 1500;

export function mountCopyButtons(root: Document | HTMLElement = document): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>(".code-copy")) {
    button.addEventListener("click", () => void copy(button));
  }
}

async function copy(button: HTMLButtonElement): Promise<void> {
  const block = button.closest(".code-block");
  const code = block?.querySelector("code");
  if (code === null || code === undefined) {
    return;
  }

  try {
    await navigator.clipboard.writeText(code.textContent ?? "");
    flash(button, COPIED_LABEL);
  } catch {
    select(code);
    button.textContent = SELECT_LABEL;
    announce(button, SELECT_LABEL);
  }
}

function announce(button: HTMLButtonElement, message: string): void {
  const status = button.parentElement?.querySelector<HTMLElement>(".code-copy-status");
  if (status !== null && status !== undefined) {
    status.textContent = message;
  }
}

function flash(button: HTMLButtonElement, label: string): void {
  button.textContent = label;
  announce(button, label);
  window.setTimeout(() => {
    button.textContent = DEFAULT_LABEL;
    announce(button, "");
  }, RESET_MS);
}

function select(node: Element): void {
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}
