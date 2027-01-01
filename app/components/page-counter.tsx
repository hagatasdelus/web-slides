export type PageCounterProps = {
  page: number;
  total: number;
  prefix?: "hud" | "notes-page";
};

export function PageCounter({ page, total, prefix = "hud" }: PageCounterProps) {
  return (
    <span class={`${prefix}-counter`} data-counter>
      <span class={`${prefix}-current`} data-counter-current>
        {page}
      </span>
      <span class="page-counter-sr">ページ目、全</span>
      <span class={`${prefix}-total`} data-counter-total>
        {total}
      </span>
      <span class="page-counter-sr">ページ</span>
    </span>
  );
}
