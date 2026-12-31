export type PageCounterProps = {
  page: number;
  total: number;
  prefix?: "hud" | "notes-page";
};

export function PageCounter({ page, total, prefix = "hud" }: PageCounterProps) {
  return (
    <span class={`${prefix}-counter`} data-counter>
      <span class={`${prefix}-current`} data-current>
        {page}
      </span>
      <span class={`${prefix}-total`} data-total>
        {total}
      </span>
    </span>
  );
}
