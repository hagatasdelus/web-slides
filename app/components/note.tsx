import type { Child } from "hono/jsx";

export type NoteProps = {
  children?: Child;
};

export function Note({ children }: NoteProps) {
  return <p class="note">{children}</p>;
}
