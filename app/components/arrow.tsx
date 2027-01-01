import { ARROW } from "../remark-format.ts";

export function Arrow() {
  return (
    <span class="arrow">
      <svg class="arrow-icon" viewBox="0 0 28 18" aria-hidden="true" focusable="false">
        <path
          d="M3.5 9 H22.5 M16.2 3.5 Q20.1 7.2 23.8 9 Q20.1 10.8 16.2 14.5"
          fill="none"
          stroke="currentColor"
          stroke-width="3.1"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span class="arrow-text">{ARROW}</span>
    </span>
  );
}
