import { Fragment } from "hono/jsx";

type Screen = "audience" | "notes";

type Shortcut = {
  keys: string;
  meaning: string;
  screens: readonly Screen[];
};

const BOTH: readonly Screen[] = ["audience", "notes"];

const SHORTCUTS: readonly Shortcut[] = [
  { keys: "→ / Space / PageDown / j / l", meaning: "次のページ", screens: BOTH },
  { keys: "← / PageUp / h / k", meaning: "前のページ", screens: BOTH },
  { keys: "gg / G", meaning: "最初のページ / 最後のページ", screens: BOTH },
  { keys: "f", meaning: "フルスクリーン", screens: BOTH },
  { keys: "o", meaning: "ライトテーブル（一覧）", screens: ["audience"] },
  { keys: "t", meaning: "テロップの表示切替", screens: BOTH },
  { keys: "v", meaning: "読み上げの開始と停止", screens: BOTH },
  { keys: "?", meaning: "このヘルプ", screens: BOTH },
  { keys: "Esc", meaning: "閉じる", screens: BOTH },
];

export function HelpDialog({ screen = "audience" }: { screen?: Screen }) {
  const shortcuts = SHORTCUTS.filter((shortcut) => shortcut.screens.includes(screen));

  return (
    <dialog class="help" data-help closedby="any" tabindex={-1} aria-labelledby="help-title">
      <h1 class="help-title" id="help-title">
        キーボード操作
      </h1>
      <dl class="help-keys">
        {shortcuts.map((shortcut) => (
          <Fragment key={shortcut.keys}>
            <dt>{shortcut.keys}</dt>
            <dd>{shortcut.meaning}</dd>
          </Fragment>
        ))}
      </dl>
      <form method="dialog" class="help-actions">
        <button type="submit" class="help-close">
          閉じる
        </button>
      </form>
    </dialog>
  );
}
